// Operator-only. Pipe a password from a secret manager to stdin.
// node scripts/corporate-account.mjs create email username ROLE "Display name"
// node scripts/corporate-account.mjs reset email (after offline identity verification)
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import bcrypt from "bcryptjs";
import {
  operatorTarget,
  openOperatorDb,
  reconcileIdentities,
  validUsername,
} from "./operator-target.mjs";
const path = operatorTarget();
const check = process.argv.includes("--check");
const [operation, identifier, configuredUsername, role, name] = process.argv
  .slice(2)
  .filter((arg) => !arg.startsWith("--"));
const email = identifier?.trim().toLowerCase();
const username = configuredUsername?.trim().toLowerCase();
if (
  !["create", "reset"].includes(operation) ||
  (operation === "create" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email || "")) ||
  !email ||
  process.stdin.isTTY
)
  throw Error("Supply operation, email and password via private stdin.");
const password = readFileSync(0, "utf8").replace(/\r?\n$/, "");
if (password.length < 14 || Buffer.byteLength(password) > 72)
  throw Error("Use at least 14 characters and at most 72 bytes.");

const db = await openOperatorDb(path);
const hash = await bcrypt.hash(password, 12);
await db.exec("BEGIN IMMEDIATE");
const now = Date.now();
try {
  if (/^postgres(?:ql)?:/.test(path))
    await db.exec("LOCK TABLE corporate_users IN SHARE ROW EXCLUSIVE MODE");
  await reconcileIdentities(db);
  let id;
  if (operation === "create") {
    if (
      !["FOUNDER", "CHAIRMAN", "CEO_MD"].includes(role) ||
      !name?.trim() ||
      !validUsername(username)
    )
      throw Error("Invalid account fields.");
    if (
      await db
        .prepare("SELECT id FROM corporate_users WHERE role=? LIMIT 1")
        .get(role)
    )
      throw Error("This role already has an account.");
    if (
      await db
        .prepare(
          "SELECT id FROM corporate_users WHERE lower(username)=? OR lower(email)=?",
        )
        .get(username.toLowerCase(), email.toLowerCase())
    )
      throw Error();
    id = randomUUID();
    if (!check)
      await db
        .prepare(
          "INSERT INTO corporate_users(id,name,email,username,password_hash,role,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)",
        )
        .run(
          id,
          name,
          email.toLowerCase(),
          username.toLowerCase(),
          hash,
          role,
          now,
          now,
        );
    if (!check)
      await db
        .prepare("INSERT INTO settings(key,value) VALUES(?,?)")
        .run("rotate:" + id, "1");
  } else {
    const account = await db
      .prepare(
        "SELECT id FROM corporate_users WHERE (lower(email)=? OR lower(username)=?) AND is_active=1",
      )
      .get(email.toLowerCase(), email.toLowerCase());
    if (!validUsername(email) && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      throw Error();
    if (!account) throw Error("No active account.");
    id = account.id;
    if (!check) {
      await db
        .prepare(
          "UPDATE corporate_users SET password_hash=?,updated_at=? WHERE id=?",
        )
        .run(hash, now, id);
      await db
        .prepare(
          "INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",
        )
        .run("rotate:" + id, "1");
      await db
        .prepare("DELETE FROM corporate_sessions WHERE user_id=?")
        .run(id);
    }
  }
  if (!check)
    await db
      .prepare(
        "INSERT INTO activity_logs(id,timestamp,action,module,target,status) VALUES(?,?,?,?,?,?)",
      )
      .run(
        randomUUID(),
        now,
        "ACCOUNT_" + operation.toUpperCase(),
        "SECURITY",
        id,
        "SUCCESS",
      );
  await db.exec("COMMIT");
} catch {
  await db.exec("ROLLBACK");
  throw Error(
    "Account change refused. Reconcile username, historical role collisions and account status; no changes committed.",
  );
} finally {
  await db.close();
}
