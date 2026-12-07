// Run after npm run build. Uses only a fresh temporary database and synthetic accounts.
import { operatorDb } from "./operator-db.mjs";
import { readFileSync } from "node:fs";
import { Client } from "pg";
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
  TGOI_BACKEND_ENABLED: "1",
  TGOI_CORPORATE_AUTH_ENABLED: "1",
  DATABASE_URL: path,
  CORPORATE_ACCESS_CODE: credentials.accessCode,
};
const socket = process.env.TGOI_TEST_PG_SOCKET;
const pgName = "tgoi_smoke_" + randomBytes(8).toString("hex");
let admin;
if (socket) {
  if (!socket.startsWith("/"))
    throw Error("Use a local PostgreSQL Unix socket directory.");
  admin = new Client({ host: socket, database: "postgres" });
  await admin.connect();
  await admin.query("CREATE DATABASE " + pgName);
  env.DATABASE_URL =
    "postgresql://" +
    encodeURIComponent(admin.user) +
    "@localhost/" +
    pgName +
    "?host=" +
    encodeURIComponent(socket);
  const db = await operatorDb(env.DATABASE_URL);
  await db.exec(
    readFileSync(
      new URL("../migrations/001-postgres.sql", import.meta.url),
      "utf8",
    ),
  );
  await db.exec(
    "INSERT INTO companies(id,name,created_at,updated_at) VALUES('shoptantra','ShopTantra',0,0)",
  );
  for (let n = 0; n < 2; n++) {
    const migration = spawnSync(
      process.execPath,
      [
        "scripts/governance-release.mjs",
        "--apply",
        "--verified-backup",
        "--local-fixture",
      ],
      { env },
    );
    assert.equal(migration.status, 0, migration.stderr.toString());
  }
  assert.equal(
    (
      await db
        .prepare(
          "SELECT count(*) AS n FROM corporate_migrations WHERE version=3",
        )
        .get()
    ).n,
    "1",
  );
  assert.equal(
    (await db.prepare("SELECT name FROM companies WHERE id='shoptantra'").get())
      .name,
    "ShopTantra",
  );
  await db.exec("INSERT INTO settings VALUES('smoke-marker','preserve')");
  // Precreated non-owner smoke role, granted to the disposable database creator.
  await db.exec("GRANT USAGE ON SCHEMA public TO tgoi_smoke_runtime");
  await db.exec(
    "GRANT SELECT,INSERT,UPDATE,DELETE ON ALL TABLES IN SCHEMA public TO tgoi_smoke_runtime",
  );
  await db.exec(
    "REVOKE INSERT,UPDATE,DELETE ON corporate_migrations FROM tgoi_smoke_runtime",
  );
  await db.exec(`DO $$ DECLARE t record; BEGIN FOR t IN SELECT tablename FROM pg_tables WHERE schemaname='public' AND rowsecurity LOOP
    EXECUTE format('CREATE POLICY smoke_runtime ON %I TO tgoi_smoke_runtime USING (true) WITH CHECK (true)',t.tablename);
    END LOOP; END $$`);
  await db.close();
}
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
let testDb;
const startServer = () =>
  spawn(
    process.execPath,
    [
      "node_modules/next/dist/bin/next",
      "start",
      "--hostname",
      "127.0.0.1",
      "--port",
      port,
    ],
    {
      env: socket
        ? {
            ...env,
            DATABASE_URL:
              env.DATABASE_URL +
              "&options=" +
              encodeURIComponent("-c role=tgoi_smoke_runtime"),
          }
        : env,
      stdio: ["ignore", "pipe", "inherit"],
    },
  );
let server = startServer();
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
  const db = (testDb = await operatorDb(env.DATABASE_URL));
  assert.equal(
    (
      await db
        .prepare("SELECT value FROM settings WHERE key='smoke-marker'")
        .get()
    ).value,
    "preserve",
  );
  const provision = spawnSync(
    process.execPath,
    [
      "scripts/corporate-account.mjs",
      "--local-fixture",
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
    for (let i = 1; i < 5; i++)
      assert.equal(
        (await login({ ...creds, password: "invalid" })).status,
        401,
      );
    assert.equal(
      (await login({ ...creds, identifier: "director@example.invalid" }))
        .status,
      401,
    );
    await db
      .prepare(
        "UPDATE submission_limits SET start=0 WHERE bucket LIKE 'executive:%'",
      )
      .run();
    assert.equal((await login(creds)).status, 428);
    const replacement = randomBytes(20).toString("hex");
    const good = await login({ ...creds, newPassword: replacement });
    creds.password = replacement;
    const page = await (await fetch(base + "/corporate/login")).text();
    for (const field of [
      'type="password"',
      "Show password",
      "Forgot password?",
      "Username",
      "Sign In",
    ])
      assert.ok(page.includes(field), field);
    if (socket) {
      await db.exec("ALTER TABLE companies DISABLE TRIGGER shoptantra_keep");
      try {
        assert.ok(
          !(await (await fetch(base + "/corporate/login")).text()).includes(
            'type="password"',
          ),
        );
      } finally {
        await db.exec("ALTER TABLE companies ENABLE TRIGGER shoptantra_keep");
      }
      await db.exec("GRANT TRUNCATE ON companies TO tgoi_smoke_runtime");
      try {
        assert.ok(
          !(await (await fetch(base + "/corporate/login")).text()).includes(
            'type="password"',
          ),
        );
      } finally {
        await db.exec("REVOKE TRUNCATE ON companies FROM tgoi_smoke_runtime");
      }
    }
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
    for (const legacy of ["CEO", "MD"]) {
      await db
        .prepare("UPDATE corporate_users SET role=? WHERE username='director'")
        .run(legacy);
      assert.equal((await login(creds)).status, 401);
      assert.equal((await request("companies")).status, 401);
      const page = await fetch(base + "/corporate/dashboard", {
        headers: { cookie },
        redirect: "manual",
      });
      assert.equal(page.status, 307);
    }
    await db
      .prepare(
        "UPDATE corporate_users SET role='CEO_MD' WHERE username='director'",
      )
      .run();
    assert.equal((await request("logout", "POST")).status, 200);
    assert.equal((await request("companies")).status, 401);
    cookie = (await login(creds)).headers.get("set-cookie").split(";")[0];
    await db.prepare("UPDATE corporate_sessions SET expires_at=0").run();
    assert.equal((await request("companies")).status, 401);
    assert.equal(
      socket
        ? 6
        : (await await db.prepare("pragma user_version").get()).user_version,
      6,
    );
    console.log(
      "valid and invalid login, role permission, logout, expiry, migration passed",
    );
  }
  const login = await fetch(base + "/api/corporate/login", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(credentials),
  });
  let cookie = login.headers.get("set-cookie").split(";")[0];
  const tag = "Fixture " + Date.now(),
    email = "fixture@example.invalid",
    ops = "/corporate/dashboard/operations?mode=";
  async function api(path, method, body, auth = true) {
    return fetch(base + "/api/corporate/" + path, {
      method,
      headers: {
        cookie: typeof auth === "string" ? auth : auth ? cookie : "",
        "content-type": "application/json",
      },
      body: JSON.stringify(body),
    });
  }
  async function post(path, data, { auth = false, match = "", expected } = {}) {
    const headers = {
      cookie: typeof auth === "string" ? auth : auth ? cookie : "",
      origin: base,
    };
    const html = await (await fetch(base + path, { headers })).text();
    const forms = [...html.matchAll(/<form\b[^>]*>[\s\S]*?<\/form>/g)].map(
      (m) => m[0],
    );
    const form = forms.find(
      (f) => /\$ACTION_(REF|ID)/.test(f) && f.includes(match),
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
  const bootstrapSecrets = Object.fromEntries(
    ["FOUNDER", "CEO_MD", "CHAIRMAN"].map((role) => [
      role,
      randomBytes(18).toString("hex"),
    ]),
  );
  // Retire the isolated login fixture before provisioning the three named accounts.
  await db
    .prepare("DELETE FROM corporate_users WHERE username='director'")
    .run();
  const seedEnv = { ...env, TGOI_CORPORATE_BOOTSTRAP_ENABLED: "1" };
  for (const [key, role] of [
    ["FOUNDER", "FOUNDER"],
    ["CEO", "CEO_MD"],
    ["CHAIRMAN", "CHAIRMAN"],
  ]) {
    seedEnv["TGOI_" + key + "_USERNAME"] = key.toLowerCase() + "_fixture";
    seedEnv["TGOI_" + key + "_INITIAL_PASSWORD"] = bootstrapSecrets[role];
  }
  const seed = () =>
    spawnSync(
      process.execPath,
      [
        "scripts/bootstrap-leadership.mjs",
        "--from-env",
        "--local-fixture",
        "--verified-backup",
      ],
      { env: seedEnv },
    );
  const parallelSeed = () =>
    once(
      spawn(
        process.execPath,
        [
          "scripts/bootstrap-leadership.mjs",
          "--from-env",
          "--local-fixture",
          "--verified-backup",
        ],
        { env: seedEnv, stdio: "ignore" },
      ),
      "exit",
    );
  for (const [code] of await Promise.all([parallelSeed(), parallelSeed()]))
    assert.equal(code, 0);
  seedEnv.TGOI_FOUNDER_INITIAL_PASSWORD = randomBytes(18).toString("hex");
  assert.equal(seed().status, 0);
  // The index arbitrates two competing activations. Historical records survive.
  await db
    .prepare("UPDATE corporate_users SET is_active=0 WHERE role='CHAIRMAN'")
    .run();
  await db
    .prepare(
      "INSERT INTO corporate_users(id,name,username,role,is_active,created_at,updated_at) VALUES('historical','Fixture','historical','CHAIRMAN',0,0,0)",
    )
    .run();
  assert.notEqual(seed().status, 0);
  const activate = async (username) => {
    const child = spawn(
      process.execPath,
      [
        "--input-type=module",
        "-e",
        `
      import { operatorTarget,openOperatorDb } from "./scripts/operator-target.mjs";
      const db=await openOperatorDb(operatorTarget());
      try { await db.prepare("UPDATE corporate_users SET is_active=1 WHERE username=?").run(process.env.TEST_USERNAME); }
      catch(e){if(e.code==="23505" || e.errcode===2067) process.exitCode=2; else throw e;}
      finally {await db.close();}
    `,
        "--",
        "--local-fixture",
      ],
      { env: { ...env, TEST_USERNAME: username }, stdio: "ignore" },
    );
    return (await once(child, "exit"))[0];
  };
  assert.deepEqual(
    (
      await Promise.all(["historical", "chairman_fixture"].map(activate))
    ).sort(),
    [0, 2],
  );
  await db.prepare("DELETE FROM corporate_users WHERE id='historical'").run();
  await db
    .prepare(
      "UPDATE corporate_users SET is_active=1 WHERE username='chairman_fixture'",
    )
    .run();
  const accounts = {};
  for (const [role, identifier] of [
    ["FOUNDER", "founder_fixture"],
    ["CEO_MD", "ceo_fixture"],
    ["CHAIRMAN", "chairman_fixture"],
  ]) {
    const submit = (password, newPassword) =>
      fetch(base + "/api/corporate/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          identifier,
          password,
          newPassword,
          accessCode: credentials.accessCode,
        }),
      });
    const first = await submit(bootstrapSecrets[role]);
    assert.equal(first.status, 428);
    assert.equal(first.headers.get("set-cookie"), null);
    const rotated = await submit(
      bootstrapSecrets[role],
      randomBytes(20).toString("hex"),
    );
    assert.equal(rotated.status, 200);
    assert.equal((await rotated.json()).user.role, role);
    for (const flag of ["httponly", "secure", "samesite=lax"])
      assert.ok(rotated.headers.get("set-cookie").toLowerCase().includes(flag));
    accounts[role] = rotated.headers.get("set-cookie").split(";")[0];
    const dashboard = await fetch(base + "/corporate/dashboard", {
      headers: { cookie: accounts[role] },
    });
    assert.equal(dashboard.status, 200);
    assert.ok(
      (await dashboard.text()).includes(
        {
          FOUNDER: "Founder",
          CHAIRMAN: "Chairman",
          CEO_MD: "CEO &amp; Managing Director",
        }[role],
      ),
    );
    assert.equal((await submit(bootstrapSecrets[role])).status, 401);
  }
  cookie = accounts.CEO_MD;
  const roleApi = (role, path, method, body) =>
    api(path, method, body, accounts[role]);
  const founderCreated = await roleApi("FOUNDER", "companies", "POST", {
    name: "Founder draft",
    status: "LIVE",
    isActive: false,
  });
  assert.equal(founderCreated.status, 200);
  const founderDraft = (await founderCreated.json()).data;
  assert.equal(
    (
      await roleApi("CHAIRMAN", "companies/" + founderDraft.id, "PATCH", {
        name: "Chairman update",
      })
    ).status,
    200,
  );
  const linkBody = {
    companyId: "shoptantra",
    url: "https://example.invalid/",
    label: "Fixture",
    isActive: true,
  };
  assert.equal(
    (
      await roleApi("CEO_MD", "websites", "POST", {
        ...linkBody,
        confirmProtected: true,
      })
    ).status,
    403,
  );
  assert.equal(
    (await roleApi("FOUNDER", "websites", "POST", linkBody)).status,
    403,
  );
  const link = await roleApi("FOUNDER", "websites", "POST", {
    ...linkBody,
    confirmProtected: true,
  });
  assert.equal(link.status, 200);
  const linkId = (await link.json()).data.id;
  assert.equal(
    (
      await roleApi("CEO_MD", "websites/" + linkId, "PATCH", {
        ...linkBody,
        companyId: "",
      })
    ).status,
    403,
  );
  assert.equal(
    (
      await roleApi("FOUNDER", "websites/" + linkId, "PATCH", {
        ...linkBody,
        confirmProtected: true,
      })
    ).status,
    200,
  );
  assert.equal(
    (await roleApi("CEO_MD", "websites/" + linkId + "?confirm=true", "DELETE"))
      .status,
    403,
  );
  const draftResponse = await roleApi("CEO_MD", "companies", "POST", {
    name: "Review fixture",
    status: "LIVE",
    isActive: true,
  });
  const draft = (await draftResponse.json()).data;
  assert.equal(
    (
      await roleApi("CHAIRMAN", "companies/" + draft.id, "PATCH", {
        operation: "approve",
        revision: draft.revision,
      })
    ).status,
    200,
  );
  assert.equal(
    (
      await roleApi("CEO_MD", "companies/" + draft.id, "PATCH", {
        name: "Revision two",
        status: "LIVE",
        isActive: true,
      })
    ).status,
    200,
  );
  assert.equal(
    (
      await roleApi("CEO_MD", "companies/" + draft.id, "PATCH", {
        operation: "publish",
        revision: draft.revision,
      })
    ).status,
    409,
  );
  const usersPath = "/corporate/dashboard/users";
  const manage = await (
    await fetch(base + usersPath, { headers: { cookie: accounts.FOUNDER } })
  ).text();
  const roleForm = [...manage.matchAll(/<form\b[^>]*>[\s\S]*?<\/form>/g)]
    .map((m) => m[0])
    .find(
      (f) => f.includes('value="CHAIRMAN"') && f.includes("Save permissions"),
    );
  assert.ok(roleForm);
  const fd = new FormData();
  for (const [tag] of roleForm.matchAll(/<input[^>]*>/g)) {
    const name = tag.match(/ name="([^"]+)"/)?.[1];
    if (
      name &&
      (tag.includes('type="hidden"') ||
        (tag.includes("checked") && name !== "COMPANY_MANAGEMENT"))
    )
      fd.set(
        name,
        (tag.match(/ value="([^"]*)"/)?.[1] || "on")
          .replaceAll("&quot;", '"')
          .replaceAll("&amp;", "&"),
      );
  }
  assert.ok(
    (
      await fetch(base + usersPath, {
        method: "POST",
        headers: { cookie: accounts.FOUNDER, origin: base },
        body: fd,
      })
    ).ok,
  );
  for (const [role, code] of [
    ["CHAIRMAN", 403],
    ["CEO_MD", 200],
    ["FOUNDER", 200],
  ])
    assert.equal(
      (
        await fetch(base + "/api/corporate/companies", {
          headers: { cookie: accounts[role] },
        })
      ).status,
      code,
    );
  console.log(
    "Verified three bootstrap identities, forced password rotation and immediate founder permission changes.",
  );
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
  const publicHas = async () =>
    (await (await fetch(base + "/company")).text()).includes(tag);
  const proposal = { revision: c.data.revision };
  assert.equal(await publicHas(), false);
  assert.equal(
    (await api(cp, "PATCH", { ...proposal, operation: "approve" })).status,
    403,
  );
  assert.equal(
    (await api(cp, "PATCH", { ...proposal, operation: "publish" })).status,
    409,
  );
  assert.equal(
    (
      await api(
        cp,
        "PATCH",
        { ...proposal, operation: "approve" },
        accounts.FOUNDER,
      )
    ).status,
    200,
  );
  assert.equal(
    (await api(cp, "PATCH", { revision: "stale", operation: "publish" }))
      .status,
    409,
  );
  assert.equal(
    (await api(cp, "PATCH", { ...proposal, operation: "publish" })).status,
    200,
  );
  assert.equal(await publicHas(), true);
  assert.equal(
    (await api(cp, "PATCH", { ...company, isActive: false }, accounts.FOUNDER))
      .status,
    200,
  );
  assert.equal(await publicHas(), false);
  assert.equal(
    (await api(cp + "?confirm=true", "DELETE", { reason: "test" })).status,
    403,
  );
  assert.equal(
    (await api(cp, "DELETE", { reason: "test" }, accounts.FOUNDER)).status,
    400,
  );
  assert.equal(
    (await api(cp + "?confirm=true", "DELETE", {}, accounts.FOUNDER)).status,
    400,
  );
  assert.equal(
    (
      await api(
        cp + "?confirm=true",
        "DELETE",
        { reason: "test" },
        accounts.FOUNDER,
      )
    ).status,
    200,
  );
  assert.equal(
    (
      await db
        .prepare("SELECT archive_reason FROM companies WHERE id=?")
        .get(c.data.id)
    ).archive_reason,
    "test",
  );
  assert.ok(
    (await (await api(cp, "GET")).json()).data.some(
      (h) => h.action === "COMPANY_ARCHIVED",
    ),
  );
  const protectedPath = "companies/shoptantra";
  const concurrent = await Promise.all([
    api(
      protectedPath,
      "PATCH",
      { category: "Protected edit", confirmProtected: "shoptantra" },
      accounts.FOUNDER,
    ),
    api(
      protectedPath,
      "PATCH",
      { name: "Fixture rename", confirmProtected: "shoptantra" },
      accounts.FOUNDER,
    ),
    api(
      protectedPath,
      "PATCH",
      { operation: "approve", revision: "fixture" },
      accounts.CEO_MD,
    ),
  ]);
  assert.deepEqual(
    concurrent.map((r) => r.status),
    [200, 409, 403],
  );
  assert.equal(
    (
      await api(
        protectedPath,
        "PATCH",
        { category: "Protected edit" },
        accounts.FOUNDER,
      )
    ).status,
    403,
  );
  assert.equal(
    (
      await api(
        protectedPath,
        "PATCH",
        { category: "Protected edit", confirmProtected: "shoptantra" },
        accounts.CEO_MD,
      )
    ).status,
    403,
  );
  assert.equal(
    (
      await api(
        protectedPath,
        "PATCH",
        { category: "Protected edit", confirmProtected: "shoptantra" },
        accounts.FOUNDER,
      )
    ).status,
    200,
  );
  for (const patch of [
    { isActive: false },
    { status: "INACTIVE" },
    { name: "Renamed" },
  ])
    assert.equal(
      (
        await api(
          "companies/shoptantra",
          "PATCH",
          { ...patch, confirmProtected: "shoptantra" },
          accounts.FOUNDER,
        )
      ).status,
      409,
    );
  assert.equal(
    (
      await api(
        "companies/shoptantra?confirm=true",
        "DELETE",
        { reason: "test" },
        accounts.FOUNDER,
      )
    ).status,
    409,
  );
  for (const sql of [
    "DELETE FROM companies",
    "UPDATE companies SET archived=1",
    "UPDATE companies SET is_active=0",
    "UPDATE companies SET status='INACTIVE'",
    "UPDATE companies SET id='renamed'",
  ])
    await assert.rejects(
      async () => await db.prepare(sql + " WHERE id='shoptantra'").run(),
    );
  console.log(
    "Verified stored revisions, approval before publication, archive reason/history and ShopTantra API/database protection.",
  );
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
  const job = await db.prepare("select id from jobs where title=?").get(tag);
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
  const application = await db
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
    (
      await db
        .prepare("select status from applications where id=?")
        .get(application.id)
    ).status,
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
  const e = await db
    .prepare("select id from enquiries where subject=?")
    .get(tag);
  assert.ok(e);
  await post(ops + "Enquiries", { id: e.id, status: "Closed" }, { auth: true });
  assert.equal(
    (await db.prepare("select status from enquiries where id=?").get(e.id))
      .status,
    "Closed",
  );
  assert.ok(
    (
      await db
        .prepare(
          "select count(*) as n from activity_logs where action='COMPANY_UPDATED'",
        )
        .get()
    ).n,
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
  if (socket && env.STORAGE_PROVIDER === "s3") {
    const image = new FormData();
    image.append(
      "file",
      new File([readFileSync("public/logo/official.webp")], "official.webp", {
        type: "image/webp",
      }),
    );
    const uploaded = await fetch(base + "/api/corporate/uploads", {
      method: "POST",
      headers: { cookie },
      body: image,
    });
    const result = await uploaded.json();
    assert.equal(uploaded.status, 200, JSON.stringify(result));
    const media = await fetch(base + result.data.url);
    assert.equal(media.status, 200);
    assert.equal(media.headers.get("content-type"), "image/webp");
    assert.ok((await media.arrayBuffer()).byteLength > 0);
    assert.equal(
      (await fetch(base + "/api/media/" + application.id + ".txt")).status,
      404,
    );
    assert.equal(
      (
        await api(
          "uploads?confirm=true&name=" + result.data.url.split("/").pop(),
          "DELETE",
        )
      ).status,
      403,
    );
    const founderCookie = accounts.FOUNDER;
    const assetCompany = (
      await (
        await api(
          "companies",
          "POST",
          {
            name: "Asset owner",
            logo: result.data.url,
            status: "LIVE",
            isActive: true,
          },
          founderCookie,
        )
      ).json()
    ).data;
    assert.equal(
      (
        await api(
          "uploads?confirm=true&name=" + result.data.url.split("/").pop(),
          "DELETE",
          undefined,
          founderCookie,
        )
      ).status,
      409,
    );
    assert.equal(
      (
        await api(
          "companies/" + assetCompany.id,
          "PATCH",
          { logo: "/logo/official.webp" },
          founderCookie,
        )
      ).status,
      200,
    );
    assert.ok(
      (await (await fetch(base + "/company")).text()).includes(
        "/logo/official.webp",
      ),
    );

    const deletion = () =>
      api(
        "uploads?confirm=true&name=" + result.data.url.split("/").pop(),
        "DELETE",
        undefined,
        founderCookie,
      );
    const attach = () =>
      api(
        "companies/" + assetCompany.id,
        "PATCH",
        { logo: result.data.url },
        founderCookie,
      );
    const [saved, removed, otherUpload] = await Promise.all([
      attach(),
      deletion(),
      fetch(base + "/api/corporate/uploads", {
        method: "POST",
        headers: { cookie },
        body: image,
      }),
    ]);
    assert.equal(otherUpload.status, 200);
    assert.deepEqual([saved.status, removed.status].sort(), [200, 409]);
    if (saved.ok) {
      assert.equal((await fetch(base + result.data.url)).status, 200);
      assert.equal(
        (
          await api(
            "companies/" + assetCompany.id,
            "PATCH",
            { logo: "/logo/official.webp" },
            founderCookie,
          )
        ).status,
        200,
      );
      assert.equal((await deletion()).status, 200);
    }
    // Resume cleanup after an interrupted object deletion.
    const retryUrl = (await otherUpload.json()).data.url;
    await db
      .prepare("UPDATE media_assets SET lifecycle='pending' WHERE key=?")
      .run("images/" + retryUrl.split("/").pop());
    assert.equal(
      (
        await api(
          "uploads?confirm=true&name=" + retryUrl.split("/").pop(),
          "DELETE",
          undefined,
          founderCookie,
        )
      ).status,
      200,
    );
    assert.equal((await fetch(base + retryUrl)).status, 404);
    assert.equal((await attach()).status, 409);
    assert.equal(
      (
        await api(
          "companies/" + assetCompany.id,
          "PATCH",
          { logo: result.data.url },
          accounts.CEO_MD,
        )
      ).status,
      409,
    );
    assert.equal((await fetch(base + result.data.url)).status, 404);
  }
  // Verify a restorable snapshot through a new, independent database connection.
  if (!socket) {
    const backup = spawnSync(
      process.execPath,
      ["scripts/backup-sqlite.mjs", path, dir],
      { encoding: "utf8" },
    );
    assert.equal(backup.status, 0);
    if (process.env.TGOI_IMPORT_TEST_SOCKET) {
      const host = process.env.TGOI_IMPORT_TEST_SOCKET;
      assert.ok(host.startsWith("/"));
      const owner = new Client({ host, database: "postgres" });
      await owner.connect();
      const name = "tgoi_smoke_" + randomBytes(8).toString("hex");
      await owner.query("CREATE DATABASE " + name);
      try {
        const database =
          "postgresql://" +
          encodeURIComponent(owner.user) +
          "@localhost/" +
          name +
          "?host=" +
          encodeURIComponent(host);
        const result = spawnSync(
          process.execPath,
          [
            "scripts/migrate-postgres.mjs",
            backup.stdout.trim(),
            "--local-fixture",
          ],
          {
            env: { ...env, TGOI_TEST_PG_SOCKET: host, DATABASE_URL: database },
          },
        );
        assert.equal(result.status, 0, result.stderr.toString());
      } finally {
        await owner.query("DROP DATABASE " + name);
        await owner.end();
      }
    }
    const restored = new DatabaseSync(backup.stdout.trim(), { readOnly: true });
    try {
      assert.equal(
        restored.prepare("SELECT status FROM enquiries WHERE id=?").get(e.id)
          .status,
        "Closed",
      );
      assert.equal(
        restored
          .prepare("SELECT status FROM applications WHERE id=?")
          .get(application.id).status,
        "Shortlisted",
      );
      assert.equal(
        restored
          .prepare("SELECT archive_reason FROM companies WHERE id=?")
          .get(c.data.id).archive_reason,
        "test",
      );
      assert.equal(
        restored
          .prepare("SELECT count(*) n FROM corporate_users WHERE is_active=1")
          .get().n,
        3,
      );
    } finally {
      restored.close();
    }
  }
  const stopped = once(server, "exit");
  server.kill();
  await stopped;
  server = startServer();
  for (let attempt = 0; attempt < 80; attempt++) {
    try {
      if ((await fetch(base + "/contact")).ok) break;
    } catch {}
    await new Promise((r) => setTimeout(r, 125));
  }
  const afterRestart = await api("companies", "GET");
  assert.equal(afterRestart.status, 200);
  assert.ok(
    (await afterRestart.json()).data.some(
      (row) => row.id === c.data.id && row.archived,
    ),
  );
  assert.equal((await api("resumes/" + application.id, "GET")).status, 200);
  assert.ok(
    (
      await (
        await fetch(base + ops + "Enquiries", { headers: { cookie } })
      ).text()
    ).includes(tag),
  );
  const chairman = await db
    .prepare("SELECT id FROM corporate_users WHERE role='CHAIRMAN'")
    .get();
  const temporary = randomBytes(18).toString("hex");
  await post(
    usersPath,
    { id: chairman.id, temporary },
    { auth: accounts.FOUNDER, match: 'name="temporary"' },
  );
  assert.equal((await roleApi("CHAIRMAN", "companies", "GET")).status, 401);
  assert.equal(
    (
      await fetch(base + "/api/corporate/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          identifier: "chairman_fixture",
          password: temporary,
          accessCode: credentials.accessCode,
        }),
      })
    ).status,
    428,
  );
  const reset = spawnSync(
    process.execPath,
    [
      "scripts/corporate-account.mjs",
      "--local-fixture",
      "reset",
      "ceo_fixture",
    ],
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
    await db.prepare("delete from " + table + " where " + key + "=?").run(val);
  await db.close();
  testDb = undefined;
  const stopping = once(server, "exit");
  server.kill();
  await stopping;
  env.TGOI_BACKEND_ENABLED = "0";
  server = startServer();
  for (let attempt = 0; attempt < 80; attempt++) {
    try {
      if ((await fetch(base)).ok) break;
    } catch {}
    await new Promise((r) => setTimeout(r, 125));
  }
  const unavailable = await fetch(base + "/corporate/login", {
    headers: { cookie },
  });
  assert.equal(unavailable.status, 200);
  const notice = await unavailable.text();
  assert.ok(
    notice.includes("Corporate sign-in and editing are currently unavailable."),
  );
  assert.ok(!notice.includes('type="password"'));
  for (const [path, method] of [
    ["login", "POST"],
    ["session", "GET"],
    ["companies", "GET"],
  ])
    assert.equal((await api(path, method)).status, 503);
  for (const path of [
    "/",
    "/company",
    "/introduction",
    "/employment",
    "/about",
    "/contact",
  ])
    assert.equal((await fetch(base + path)).status, 200);
  console.log(
    "Company/publication/permission, editorial, jobs, applications, resume download, contact validation, enquiry and audit checks passed.",
  );
} finally {
  if (testDb) await testDb.close();
  if (server.exitCode === null) {
    const exited = once(server, "exit");
    server.kill();
    await exited;
  }
  if (admin) {
    await admin.query("DROP DATABASE " + pgName + " WITH (FORCE)");
    await admin.end();
  }
  rmSync(dir, { recursive: true, force: true });
}
