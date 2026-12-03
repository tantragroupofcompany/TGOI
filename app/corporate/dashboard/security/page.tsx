import { getSession } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { requirePermission, pageHasModulePermission } from "@/lib/auth/guards";
import { redirect } from "next/navigation";
import { randomUUID } from "node:crypto";
async function revoke() {
  "use server";
  const guard = await requirePermission("SETTINGS");
  if ("response" in guard) throw new Error("Access denied");
  const db = getDb();
  db.exec("BEGIN IMMEDIATE");
  try {
    db.prepare("DELETE FROM corporate_sessions WHERE user_id=?").run(
      guard.session.userId,
    );
    db.prepare(
      "INSERT INTO activity_logs(id,timestamp,action,user_id,module,status) VALUES(?,?,?,?,?,?)",
    ).run(
      randomUUID(),
      Date.now(),
      "SESSIONS_REVOKED",
      guard.session.userId,
      "Security",
      "success",
    );
    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
  redirect("/corporate/login");
}
export default async function Security() {
  if (!(await pageHasModulePermission("SETTINGS")))
    return <p>Access denied.</p>;
  const session = await getSession();
  if (!session) return null;
  const row = getDb()
    .prepare(
      "SELECT count(*) AS n FROM corporate_sessions WHERE expires_at>? AND user_id=?",
    )
    .get(Date.now(), session.userId);
  return (
    <section>
      <h1 className="text-3xl">Security settings</h1>
      <p className="my-4">Your active sessions: {Number(row?.n)}</p>
      <form action={revoke}>
        <button className="cta">Sign out of all my sessions</button>
      </form>
    </section>
  );
}
