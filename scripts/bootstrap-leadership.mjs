// Operator only: pipe a JSON object keyed by role from a private secret file.
import { operatorDb } from "./operator-db.mjs";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
const roles = [
  ["FOUNDER", "FOUNDER", "founder_2026", "NILESH JADAV"],
  ["CEO_MD", "CEO", "ceo_2026", "JAYESH JADAV"],
  ["CHAIRMAN", "CHAIRMAN", "chairman_2026", "NAYNA JADAV"],
].map(([role, key, legacy, name]) => [
  role, key, (process.env["TGOI_" + key + "_USERNAME"] ?? legacy).trim().toLowerCase(), name
]);
const fromEnv = process.argv.includes("--from-env");
const { corporateAuthIssues } = await import("../lib/backend-mode.ts");
const issues = corporateAuthIssues();
if (process.argv.includes("--check-auth")) {
  if (issues.length) {
    console.error(
      "Missing, disabled or invalid settings: " + issues.join(", "),
    );
    process.exit(1);
  }
  console.log(
    "Runtime configuration valid. Connectivity and schema have not been checked.",
  );
  process.exit(0);
}
if (
  fromEnv &&
  (!process.argv.includes("--local-fixture") || process.env.VERCEL)
) {
  try {
    const url = new URL(process.env.DATABASE_URL);
    if (
      !["postgres:", "postgresql:"].includes(url.protocol) ||
      !url.hostname ||
      url.searchParams.get("sslmode") !== "verify-full"
    )
      throw Error();
  } catch {
    if (!issues.includes("DATABASE_URL")) issues.push("DATABASE_URL");
  }
}
if (process.env.TGOI_CORPORATE_BOOTSTRAP_ENABLED !== "1")
  issues.push("TGOI_CORPORATE_BOOTSTRAP_ENABLED");
if (process.argv.includes("--check") || fromEnv) {
  for (const [, key, expected] of roles) {
    if (!process.env["TGOI_" + key + "_USERNAME"] || !/^\w[\w.-]{1,63}$/.test(expected) || roles.filter((r) => r[2] === expected).length !== 1)
      issues.push("TGOI_" + key + "_USERNAME");
    const password = process.env["TGOI_" + key + "_INITIAL_PASSWORD"];
    if (!password || password.length < 8 || Buffer.byteLength(password) > 72)
      issues.push("TGOI_" + key + "_INITIAL_PASSWORD");
  }
}
if (issues.length) {
  console.error("Missing, disabled or invalid settings: " + issues.join(", "));
  process.exit(1);
}
if (process.argv.includes("--check")) {
  console.log("Configuration valid. Database and backup not checked.");
  process.exit(0);
}
if (!process.argv.includes("--verified-backup"))
  throw Error(
    "Verify target ownership and restore the authoritative backup before passing --verified-backup.",
  );
if (!fromEnv && process.stdin.isTTY)
  throw Error("Use --from-env or private stdin.");
let secrets;
if (!fromEnv) {
  try {
    secrets = JSON.parse(readFileSync(0, "utf8"));
  } catch {
    throw Error("Invalid private bootstrap input.");
  }
}
const db = await operatorDb(process.env.DATABASE_URL).catch(() => {
  throw Error("Cannot connect to configured DATABASE_URL.");
});
try {
  await db.exec("BEGIN IMMEDIATE");
  if (/^postgres(?:ql)?:/.test(process.env.DATABASE_URL))
    await db.exec("LOCK TABLE corporate_users IN SHARE ROW EXCLUSIVE MODE");
  const active = await db
    .prepare("SELECT count(*) AS n FROM corporate_users WHERE is_active=1")
    .get();
  let matched = 0;
  for (const [role, , username] of roles) {
    const existing = await db
      .prepare(
        "SELECT role,is_active,password_hash FROM corporate_users WHERE lower(username)=?",
      )
      .get(username);
    if (existing) {
      if (
        existing.role !== role ||
        Number(existing.is_active) !== 1 ||
        !/^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/.test(
          existing.password_hash || "",
        )
      )
        throw Error("Existing identity requires reconciliation.");
      matched++;
    }
  }
  if (matched !== Number(active.n))
    throw Error("Unknown active identity; reconcile before provisioning.");
  for (const [role, key, username, name] of roles) {
    if (
      await db
        .prepare("SELECT id FROM corporate_users WHERE lower(username)=?")
        .get(username)
    )
      continue;
    if (await db.prepare("SELECT id FROM corporate_users WHERE role=? LIMIT 1").get(role))
      throw Error("Existing role requires reconciliation.");
    const password = fromEnv
      ? process.env["TGOI_" + key + "_INITIAL_PASSWORD"]
      : secrets[role];
    if (
      typeof password !== "string" ||
      password.length < 8 ||
      Buffer.byteLength(password) > 72
    )
      throw Error("Invalid bootstrap input.");
    const id = randomUUID(),
      now = Date.now();
    await db
      .prepare(
        "INSERT INTO corporate_users(id,name,username,role,password_hash,created_at,updated_at) VALUES(?,?,?,?,?,?,?)",
      )
      .run(id, name, username, role, await bcrypt.hash(password, 12), now, now);
    await db
      .prepare("INSERT INTO settings(key,value) VALUES(?,?)")
      .run("rotate:" + id, "1");
    await db
      .prepare(
        "INSERT INTO activity_logs(id,timestamp,action,module,target,status) VALUES(?,?,?,?,?,?)",
      )
      .run(
        randomUUID(),
        now,
        "ACCOUNT_BOOTSTRAPPED",
        "Security",
        id,
        "success",
      );
  }
  await db.exec("COMMIT");
} catch {
  await db.exec("ROLLBACK");
  throw Error("Bootstrap refused; no accounts changed.");
} finally {
  await db.close();
}
