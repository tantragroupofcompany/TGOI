// Production-build smoke test. Owns an isolated database, port and synthetic accounts.
import assert from "node:assert/strict";
import { spawn, execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, readFileSync, unlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomBytes } from "node:crypto";
import { createServer } from "node:net";
import { createClient } from "@libsql/client";
const tmp = mkdtempSync(join(tmpdir(), "tgoi-test-")),
  secret = () => randomBytes(24).toString("hex"),
  gate = secret();
const env = {
  ...process.env,
  BLOB_READ_WRITE_TOKEN: "",
  VERCEL: "",
  DATABASE_URL: "file:" + join(tmp, "test.db"),
  DATABASE_AUTH_TOKEN: "",
  CORPORATE_ACCESS_CODE: gate,
};
const probe = createServer();
await new Promise((r) => probe.listen(0, "127.0.0.1", r));
const port = probe.address().port;
await new Promise((r) => probe.close(r));
const base = "http://localhost:" + port;
const start = () =>
  spawn(
    process.execPath,
    ["node_modules/next/dist/bin/next", "start", "-p", String(port)],
    { env, stdio: "ignore" },
  );
let server = start();
const db = createClient({ url: env.DATABASE_URL });
async function req(path, status, opts = {}) {
  const res = await fetch(base + path, { redirect: "manual", ...opts });
  assert.equal(
    res.status,
    status,
    path + " expected " + status + " got " + res.status,
  );
  return res;
}
const json = (obj, cookie = "", method = "POST") => ({
  method,
  headers: { cookie, "content-type": "application/json" },
  body: JSON.stringify(obj),
});
try {
  for (let i = 0; i < 80; i++) {
    try {
      if ((await fetch(base + "/robots.txt")).ok) break;
    } catch {}
    await new Promise((r) => setTimeout(r, 250));
  }
  for (const path of [
    "/",
    "/company",
    "/introduction",
    "/employment",
    "/about",
    "/contact",
    "/leadership",
    "/corporate/login",
    "/sitemap.xml",
    "/robots.txt",
  ])
    await req(path, 200);
  const leadership = await (await req("/leadership", 200)).text();
  for (const name of ["NILESH JADAV", "NAYNA JADAV", "JAYESH JADAV"])
    assert.ok(leadership.includes(name));
  const contact = await (await req("/contact", 200)).text();
  assert.ok(
    contact.includes('href="tel:+919099948941"') &&
      contact.includes('href="mailto:tantragroupofindustries@yahoo.com"'),
  );
  await req("/companies", 308);
  for (const path of ["", "/leadership", "/companies"])
    await req("/corporate/dashboard" + path, 307);
  for (const path of [
    "companies",
    "leadership",
    "contact",
    "logs",
    "settings",
    "resumes/test",
  ])
    await req("/api/corporate/" + path, 401);
  assert.match(
    await (await req("/contact", 200)).text(),
    /tantragroupofindustries@yahoo.com/,
  );
  await req(
    "/api/corporate/login",
    401,
    json({ accessCode: secret(), identifier: "invalid", password: secret() }),
  );
  const cookies = {};
  for (const [role, identifier] of Object.entries({
    FOUNDER: "founder_2026",
    CEO: "ceo_2026",
    CHAIRMAN: "chairman_2026",
  })) {
    const pw = secret(),
      fresh = secret(),
      payload = { accessCode: gate, identifier, password: pw };
    execFileSync(
      process.execPath,
      ["scripts/corporate-account.mjs", "bootstrap", role],
      { env: { ...env, TEMPORARY_PASSWORD: pw } },
    );
    const rotate = await req("/api/corporate/login", 428, json(payload));
    assert.equal(rotate.headers.get("set-cookie"), null);
    const login = await req(
      "/api/corporate/login",
      200,
      json({ ...payload, replacement: fresh }),
    );
    const cookie = login.headers.get("set-cookie").split(";")[0];
    cookies[role] = cookie;
    await req("/api/corporate/settings", role === "FOUNDER" ? 200 : 403, {
      headers: { cookie },
    });
    await req("/corporate/dashboard", 200, { headers: { cookie } });
    const data = {
      name: "Test division " + role,
      status: "LIVE",
      isActive: false,
    };
    const added = await (
        await req("/api/corporate/companies", 200, json(data, cookie))
      ).json(),
      path = "/api/corporate/companies/" + added.data.id;
    assert.ok(!(await (await req("/company", 200)).text()).includes(data.name));
    await req(path, 200, json({ ...data, isActive: true }, cookie, "PATCH"));
    assert.ok((await (await req("/company", 200)).text()).includes(data.name));
    await req(path + "?confirm=true", 200, {
      method: "DELETE",
      headers: { cookie },
    });
  }
  async function action(area, values, cookie = cookies.FOUNDER) {
    const path = "/corporate/dashboard/operations/" + area;
    const html = await (await req(path, 200, { headers: { cookie } })).text();
    const marker = html.match(/name="(\$ACTION_ID_[a-zA-Z0-9]+)"/);
    assert.ok(marker, area + " must render a server form");
    const form = new FormData();
    form.set(marker[1], "");
    for (const [k, v] of Object.entries(values)) form.set(k, v);
    await req(path, 200, {
      method: "POST",
      headers: { cookie, origin: base },
      body: form,
    });
  }
  await action("jobs", {
    id: "sample",
    title: "Test opening",
    category: "Operations",
    description: "Synthetic opening",
    qualifications: "Degree",
    responsibilities: "Coordinate",
    employment: "Full time",
    location: "Gujarat",
    published: "on",
  });
  const job = (await db.execute("SELECT * FROM jobs WHERE id='sample'"))
    .rows[0];
  assert.equal(job.location, "Gujarat");
  assert.equal(job.description, "Synthetic opening");
  await action("about", {
    slug: "about",
    section: "profile",
    text: "Synthetic approved profile",
    intent: "draft",
  });
  assert.ok(
    !(await (await req("/about", 200)).text()).includes(
      "Synthetic approved profile",
    ),
  );
  await action("about", {
    slug: "about",
    section: "profile",
    text: "Synthetic approved profile",
    intent: "publish",
  });
  assert.ok(
    (await (await req("/about", 200)).text()).includes(
      "Synthetic approved profile",
    ),
  );
  await action("security", { role: "CEO", module: "COMPANY_MANAGEMENT" });
  await req("/api/corporate/companies", 403, {
    headers: { cookie: cookies.CEO },
  });
  await action("security", {
    role: "CEO",
    module: "COMPANY_MANAGEMENT",
    allowed: "on",
  });
  const upload = new FormData();
  upload.set(
    "file",
    new Blob([readFileSync("app/icon.png")], { type: "image/png" }),
    "portrait.png",
  );
  const stored = await (
    await req("/api/corporate/uploads", 200, {
      method: "POST",
      headers: { cookie: cookies.FOUNDER },
      body: upload,
    })
  ).json();
  assert.match(stored.data.url, /^\/uploads\/[a-z0-9]+-[a-f0-9]{16}\.png$/);
  try {
    const records = await (
      await req("/api/corporate/leadership", 200, {
        headers: { cookie: cookies.FOUNDER },
      })
    ).json();
    const founder = records.data.find((r) => r.roleKey === "FOUNDER");
    await req(
      "/api/corporate/leadership/" + founder.id,
      200,
      json(
        {
          ...founder,
          photo: stored.data.url,
          biography: "Synthetic biography",
        },
        cookies.FOUNDER,
        "PATCH",
      ),
    );
    const leadership = await (await req("/leadership", 200)).text();
    assert.ok(
      leadership.includes("Synthetic biography") &&
        leadership.includes(stored.data.url),
    );
  } finally {
    unlinkSync("public" + stored.data.url);
  }
  const form = new FormData();
  for (const [k, v] of Object.entries({
    name: "Test Person",
    email: "test@example.invalid",
    mobile: "1111111111",
    kind: "enquiry",
    type: "General",
    subject: "Test",
    message: "Test enquiry",
  }))
    form.set(k, v);
  const submit = () => ({
    method: "POST",
    headers: { origin: base },
    body: form,
  });
  await req("/api/intake", 201, submit());
  form.set("kind", "application");
  form.set("job", "sample");
  form.set("qualification", "Degree");
  form.set("experience", "Test");
  form.set("letter", "Cover letter");
  const pdf = "%PDF-1.4\nSynthetic fixture\n%%EOF";
  form.set(
    "resume",
    new Blob([pdf], { type: "application/pdf" }),
    "fixture.pdf",
  );
  await req("/api/intake", 201, submit());
  const id = (await db.execute("SELECT id FROM applications")).rows[0].id;
  const stopped = new Promise((r) => server.once("exit", r));
  server.kill();
  await stopped;
  server = start();
  for (let i = 0; i < 80; i++) {
    try {
      if ((await fetch(base + "/robots.txt")).ok) break;
    } catch {}
    await new Promise((r) => setTimeout(r, 250));
  }
  const cookie = cookies.FOUNDER;
  for (const [area, expected] of [
    ["enquiries", "Test enquiry"],
    ["applications", "Test Person"],
  ]) {
    assert.ok(
      (
        await (
          await req("/corporate/dashboard/operations/" + area, 200, {
            headers: { cookie },
          })
        ).text()
      ).includes(expected),
    );
  }
  for (const path of [
    "jobs",
    "applications",
    "enquiries",
    "security",
    "users",
    "about",
  ])
    await req("/corporate/dashboard/operations/" + path, 200, {
      headers: { cookie },
    });
  assert.equal(
    await (
      await req("/api/corporate/resumes/" + id, 200, { headers: { cookie } })
    ).text(),
    pdf,
  );
  await action("applications", { id, status: "Shortlisted" });
  assert.equal(
    (await db.execute("SELECT status FROM applications")).rows[0].status,
    "Shortlisted",
  );
  const temporary = secret();
  const chair = (
    await db.execute("SELECT id FROM corporate_users WHERE role='CHAIRMAN'")
  ).rows[0].id;
  assert.throws(() =>
    execFileSync(
      process.execPath,
      ["scripts/corporate-account.mjs", "reset", "CHAIRMAN"],
      { env: { ...env, TEMPORARY_PASSWORD: temporary }, stdio: "ignore" },
    ),
  );
  await action("users", { id: chair, role: "CHAIRMAN", intent: "reset" });
  execFileSync(
    process.execPath,
    ["scripts/corporate-account.mjs", "reset", "CHAIRMAN"],
    { env: { ...env, TEMPORARY_PASSWORD: temporary } },
  );
  await req("/api/corporate/companies", 401, {
    headers: { cookie: cookies.CHAIRMAN },
  });
  await req(
    "/api/corporate/login",
    428,
    json({
      accessCode: gate,
      identifier: "chairman_2026",
      password: temporary,
    }),
  );
  await req("/api/corporate/logout", 200, {
    method: "POST",
    headers: { cookie },
  });
  await req("/api/corporate/settings", 401, { headers: { cookie } });
  await db.execute("UPDATE sessions SET expires=0");
  await req("/api/corporate/companies", 401, {
    headers: { cookie: cookies.CEO },
  });
  const bad = { accessCode: gate, identifier: "invalid", password: secret() };
  let limited = false;
  for (let i = 0; i < 12; i++) {
    const res = await fetch(base + "/api/corporate/login", json(bad));
    if (res.status === 429) {
      limited = true;
      break;
    }
    assert.equal(res.status, 401);
  }
  assert.ok(limited);
  await req("/api/intake", 403, {
    ...submit(),
    headers: { origin: "https://example.invalid" },
  });
  console.log(
    "Passed public routes, protected reads, three role logins, first-login rotation, company CRUD/publication, intake, private download, logout and expiry.",
  );
} finally {
  server.kill();
  db.close();
  rmSync(tmp, { recursive: true, force: true });
}
