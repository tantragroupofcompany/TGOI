// Operator only: pipe a JSON object keyed by role from a private secret file.
import { operatorDb } from "./operator-db.mjs";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
if (process.stdin.isTTY || !process.env.DATABASE_URL)
  throw Error("Configure the target database and private stdin.");
const secrets = JSON.parse(readFileSync(0, "utf8"));
const db = await operatorDb(process.env.DATABASE_URL);
try {
  await db.exec("BEGIN IMMEDIATE");
  if (/^postgres(?:ql)?:/.test(process.env.DATABASE_URL))
    await db.exec("LOCK TABLE corporate_users IN SHARE ROW EXCLUSIVE MODE");
  if (
    await db
      .prepare("SELECT id FROM corporate_users WHERE is_active=1 LIMIT 1")
      .get()
  )
    throw Error("Reconcile existing executive identities before provisioning.");
  for (const [role, username, name] of [
    ["FOUNDER", "founder_2026", "NILESH JADAV"],
    ["CEO_MD", "ceo_2026", "JAYESH JADAV"],
    ["CHAIRMAN", "chairman_2026", "NAYNA JADAV"],
  ]) {
    const password = secrets[role];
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
