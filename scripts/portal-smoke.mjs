// Run after npm run build. Uses only a fresh temporary database and synthetic accounts.
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { randomBytes } from "node:crypto";
import { spawn, spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "node:net";
import { once } from "node:events";
const dir = mkdtempSync(join(tmpdir(), "tgoi-smoke-")),
  path = join(dir, "test.db");
const credentials = {
  identifier: "director",
  password: randomBytes(24).toString("hex"),
  accessCode: randomBytes(24).toString("hex"),
};
const env = {
  ...process.env,
  DATABASE_URL: path,
  CORPORATE_ACCESS_CODE: credentials.accessCode,
};
const probe = createServer();
probe.listen(0, "127.0.0.1");
await once(probe, "listening");
const port = String(probe.address().port);
await new Promise((r) => probe.close(r));
// Exercise an upgrade from the original unversioned schema and preserve existing settings.
const prior = new DatabaseSync(path);
prior.exec(
  "CREATE TABLE settings(key TEXT PRIMARY KEY,value TEXT NOT NULL DEFAULT ''); INSERT INTO settings VALUES('smoke-marker','preserve');",
);
prior.close();
const server = spawn(
  process.execPath,
  [
    "node_modules/next/dist/bin/next",
    "start",
    "--hostname",
    "127.0.0.1",
    "--port",
    port,
  ],
  { env, stdio: ["ignore", "pipe", "inherit"] },
);
try {
  const base = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error("Startup timed out")), 30000);
    server.once("exit", () => {
      clearTimeout(timer);
      reject(Error("Server exited"));
    });
    server.stdout.on("data", (chunk) => {
      const m = chunk.toString().match(/http:\/\/127\.0\.0\.1:\d+/);
      if (m) {
        clearTimeout(timer);
        resolve(m[0]);
      }
    });
  });
  for (let i = 0; i < 50; i++) {
    try {
      if ((await fetch(base)).ok) break;
    } catch {
      /* server is starting */
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  const db = new DatabaseSync(path);
  assert.equal(
    db.prepare("SELECT value FROM settings WHERE key='smoke-marker'").get()
      .value,
    "preserve",
  );
  const provision = spawnSync(
    process.execPath,
    [
      "scripts/corporate-account.mjs",
      "create",
      "director@example.invalid",
      "director",
      "CEO_MD",
      "Test Director",
    ],
    { input: credentials.password, env },
  );
  assert.equal(provision.status, 0);
  {
    const creds = credentials;
    const login = (body) =>
      fetch(base + "/api/corporate/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
    assert.equal((await login({ ...creds, password: "invalid" })).status, 401);
    const good = await login(creds);
    assert.equal(good.status, 200);
    let cookie = good.headers.get("set-cookie").split(";")[0];
    const request = (path, method = "GET", body) =>
      fetch(base + "/api/corporate/" + path, {
        method,
        headers: { cookie, "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
    assert.equal((await request("companies")).status, 200);
    assert.equal((await request("settings")).status, 403);
    assert.equal((await request("logout", "POST")).status, 200);
    assert.equal((await request("companies")).status, 401);
    cookie = (await login(creds)).headers.get("set-cookie").split(";")[0];
    db.prepare("UPDATE corporate_sessions SET expires_at=0").run();
    assert.equal((await request("companies")).status, 401);
    assert.equal(db.prepare("pragma user_version").get().user_version, 4);
    console.log(
      "valid and invalid login, role permission, logout, expiry, migration passed",
    );
  }
  const login = await fetch(base + "/api/corporate/login", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(credentials),
  });
  const cookie = login.headers.get("set-cookie").split(";")[0],
    tag = "Fixture " + Date.now(),
    email = "fixture@example.invalid",
    ops = "/corporate/dashboard/operations?mode=";
  async function api(path, method, body, auth = true) {
    return fetch(base + "/api/corporate/" + path, {
      method,
      headers: {
        cookie: auth ? cookie : "",
        "content-type": "application/json",
      },
      body: JSON.stringify(body),
    });
  }
  async function post(path, data, { auth = false, match = "", expected } = {}) {
    const headers = { cookie: auth ? cookie : "", origin: base };
    const html = await (await fetch(base + path, { headers })).text();
    const forms = [...html.matchAll(/<form\b[^>]*>[\s\S]*?<\/form>/g)].map(
      (m) => m[0],
    );
    const form = forms.find(
      (f) => f.includes("$ACTION_REF") && f.includes(match),
    );
    assert.ok(form, "Form: " + path);
    const fd = new FormData();
    for (const [input] of form.matchAll(/<input type="hidden"[^>]*>/g)) {
      const name = input.match(/ name="([^"]+)"/)?.[1],
        value = input.match(/ value="([^"]*)"/)?.[1] || "";
      if (name)
        fd.set(name, value.replaceAll("&quot;", '"').replaceAll("&amp;", "&"));
    }
    for (const [k, v] of Object.entries(data)) fd.set(k, v);
    const res = await fetch(base + path, { method: "POST", headers, body: fd });
    const result = await res.text();
    assert.equal(res.status, 200);
    if (expected)
      assert.ok(result.includes(expected), path + ": missing " + expected);
  }
  const company = {
    name: tag,
    category: "Test",
    status: "LIVE",
    isActive: true,
  };
  for (const [method, path] of [
    ["POST", "companies"],
    ["PATCH", "companies/test"],
    ["DELETE", "companies/test?confirm=true"],
  ])
    assert.equal((await api(path, method, undefined, false)).status, 401);
  const c = await (await api("companies", "POST", company)).json();
  assert.ok(c.data.id);
  const cp = "companies/" + c.data.id;
  assert.ok((await (await fetch(base + "/company")).text()).includes(tag));
  assert.equal(
    (await api(cp, "PATCH", { ...company, isActive: false })).status,
    200,
  );
  assert.ok(!(await (await fetch(base + "/company")).text()).includes(tag));
  assert.equal((await api(cp, "DELETE")).status, 400);
  assert.equal((await api(cp + "?confirm=true", "DELETE")).status, 200);
  await post(
    ops + "Content",
    {
      section: "Introduction",
      title: tag,
      body: "## Beginning\nTest body",
      image: "",
      published: "on",
    },
    { auth: true },
  );
  assert.ok((await (await fetch(base + "/introduction")).text()).includes(tag));
  await post(
    ops + "Vacancies",
    {
      title: tag,
      category: "Test",
      location: "Local",
      employment_type: "Full time",
      description: "Test role",
      responsibilities: "Testing",
      qualification: "Test",
      experience: "Test",
      salary: "",
      published: "on",
    },
    { auth: true },
  );
  const job = db.prepare("select id from jobs where title=?").get(tag);
  assert.ok(job);
  const person = { name: "Test Applicant", email, mobile: "9000000000" };
  const app = {
    ...person,
    kind: "application",
    job: job.id,
    qualification: "Test",
    experience: "Test",
    cover: "",
    consent: "on",
  };
  await post(
    "/employment",
    {
      ...app,
      resume: new File(["binary"], "test.exe", {
        type: "application/octet-stream",
      }),
    },
    { expected: "Attach a plain text resume" },
  );
  await post(
    "/employment",
    {
      ...app,
      resume: new File(["Synthetic plain text resume."], "test.txt", {
        type: "text/plain",
      }),
    },
    { expected: "Your application has been received" },
  );
  const application = db
    .prepare("select id from applications where job_id=?")
    .get(job.id);
  assert.ok(application);
  assert.equal(
    (await api("resumes/" + application.id, "GET", undefined, false)).status,
    401,
  );
  assert.equal(
    await (await api("resumes/" + application.id, "GET")).text(),
    "Synthetic plain text resume.",
  );
  await post(
    ops + "Applications",
    { id: application.id, status: "Shortlisted" },
    { auth: true },
  );
  assert.equal(
    db.prepare("select status from applications where id=?").get(application.id)
      .status,
    "Shortlisted",
  );
  const enquiry = {
    ...person,
    subject: tag,
    type: "Business",
    message: "Synthetic verification enquiry.",
  };
  await post(
    "/contact",
    { ...enquiry, email: "invalid" },
    { expected: "Enter a valid email" },
  );
  await post("/contact", enquiry, {
    expected: "Your enquiry has been received",
  });
  const e = db.prepare("select id from enquiries where subject=?").get(tag);
  assert.ok(e);
  await post(ops + "Enquiries", { id: e.id, status: "Closed" }, { auth: true });
  assert.equal(
    db.prepare("select status from enquiries where id=?").get(e.id).status,
    "Closed",
  );
  assert.ok(
    db
      .prepare(
        "select count(*) as n from activity_logs where action='COMPANY_UPDATED'",
      )
      .get().n,
  );
  assert.equal(
    (
      await fetch(base + "/api/corporate/logout", {
        method: "POST",
        headers: { origin: "https://external.invalid", cookie },
      })
    ).status,
    403,
  );
  const home = await (await fetch(base)).text();
  for (const path of [
    "/company",
    "/introduction",
    "/employment",
    "/about",
    "/contact",
    "/corporate/login",
  ]) {
    assert.ok(home.includes('href="' + path + '"'));
    assert.equal((await fetch(base + path)).status, 200);
  }
  const sitemap = await (await fetch(base + "/sitemap.xml")).text();
  assert.equal((sitemap.match(/<loc>/g) || []).length, 6);
  assert.ok(
    !(await (await fetch(base + "/employment")).text()).includes(person.email),
  );
  const reset = spawnSync(
    process.execPath,
    ["scripts/corporate-account.mjs", "reset", "director@example.invalid"],
    { input: randomBytes(24).toString("hex"), env },
  );
  assert.equal(reset.status, 0);
  assert.equal((await api("companies", "GET")).status, 401);
  for (const [table, key, val] of [
    ["applications", "id", application.id],
    ["jobs", "id", job.id],
    ["enquiries", "id", e.id],
    ["editorial", "title", tag],
  ])
    db.prepare("delete from " + table + " where " + key + "=?").run(val);
  console.log(
    "Company/publication/permission, editorial, jobs, applications, resume download, contact validation, enquiry and audit checks passed.",
  );
} finally {
  if (server.exitCode === null) {
    const exited = once(server, "exit");
    server.kill();
    await exited;
  }
  rmSync(dir, { recursive: true, force: true });
}
