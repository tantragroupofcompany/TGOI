// Run only from a trusted operator shell after the application schema exists.
import { createClient } from "@libsql/client";
import bcrypt from "bcryptjs";
import { randomUUID } from "node:crypto";
const accounts = {
  FOUNDER: ["founder_2026", "NILESH JADAV"],
  CEO: ["ceo_2026", "JAYESH JADAV"],
  CHAIRMAN: ["chairman_2026", "NAYNA JADAV"],
};
const mode = process.argv[2],
  role = process.argv[3],
  pw = process.env.TEMPORARY_PASSWORD;
if (
  !["bootstrap", "reset"].includes(mode) ||
  !Object.hasOwn(accounts, role) ||
  !pw ||
  pw.length < 8 ||
  Buffer.byteLength(pw) > 72 ||
  !process.env.DATABASE_URL
)
  throw Error(
    "Specify bootstrap/reset, role, DATABASE_URL and TEMPORARY_PASSWORD via trusted environment.",
  );
const db = createClient({
  url: process.env.DATABASE_URL,
  authToken: process.env.DATABASE_AUTH_TOKEN,
});
const [username, name] = accounts[role],
  hash = await bcrypt.hash(pw, 12),
  tx = await db.transaction("write");
try {
  const match = (
    await tx.execute({
      sql: "SELECT id FROM corporate_users WHERE username=? AND role=?",
      args: [username, role],
    })
  ).rows[0];
  if ((mode === "reset") !== !!match)
    throw Error("Account state does not match requested operation.");
  const id = match?.id || randomUUID(),
    now = Date.now();
  if (mode === "reset") {
    const approval = await tx.execute({
      sql: "DELETE FROM settings WHERE key=? AND CAST(value AS INTEGER)>?",
      args: ["resetApproval:" + id, now],
    });
    if (approval.rowsAffected !== 1)
      throw Error("A current Founder reset approval is required.");
  }
  if (mode === "bootstrap")
    await tx.execute({
      sql: "INSERT INTO corporate_users (id,name,username,password_hash,role,created_at,updated_at) VALUES (?,?,?,?,?,?,?)",
      args: [id, name, username, hash, role, now, now],
    });
  else
    await tx.execute({
      sql: "UPDATE corporate_users SET password_hash=?,updated_at=? WHERE id=?",
      args: [hash, now, id],
    });
  await tx.execute({
    sql: "INSERT OR IGNORE INTO password_rotation VALUES (?)",
    args: [id],
  });
  await tx.execute({ sql: "DELETE FROM sessions WHERE user_id=?", args: [id] });
  await tx.execute({
    sql: "INSERT INTO activity_logs(id,timestamp,action,user_id) VALUES (?,?,?,?)",
    args: [randomUUID(), now, "ACCOUNT_" + mode.toUpperCase(), id],
  });
  await tx.commit();
  console.log("Account updated. Password change required.");
} finally {
  tx.close();
  db.close();
}
