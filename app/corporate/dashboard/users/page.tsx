import { hashPassword } from "@/lib/auth/password";
import { allowedModules } from "@/lib/auth/effective";
import { MODULES_FOR_ROLE } from "@/lib/auth/permissions";
import { requirePermission } from "@/lib/auth/guards";
import { getDb, transaction } from "@/lib/db";
import { revalidatePath } from "next/cache";
import { randomUUID } from "node:crypto";
const path = "/corporate/dashboard/users";
async function save(f: FormData) {
  "use server";
  const guard = await requirePermission("SETTINGS");
  if ("response" in guard || guard.session.role !== "FOUNDER")
    throw Error("Access denied");
  const db = getDb(),
    role = f.get("role");
  if (role !== "CEO_MD" && role !== "CHAIRMAN") throw Error("Invalid role");
  await transaction(async () => {
    for (const m of MODULES_FOR_ROLE.FOUNDER.filter((m) => m !== "SETTINGS"))
      await db
        .prepare(
          "INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",
        )
        .run("permission:" + role + ":" + m, f.has(m) ? "1" : "0");
    await db
      .prepare(
        "INSERT INTO activity_logs(id,timestamp,action,user_id,module,target,status) VALUES(?,?,?,?,?,?,?)",
      )
      .run(
        randomUUID(),
        Date.now(),
        "PERMISSIONS_UPDATED",
        guard.session.userId,
        "Security",
        role,
        "success",
      );
  });
  revalidatePath(path);
}
async function recover(f: FormData) {
  "use server";
  const guard = await requirePermission("SETTINGS");
  if ("response" in guard || guard.session.role !== "FOUNDER")
    throw Error("Access denied");
  const id = String(f.get("id")),
    password = String(f.get("temporary") || "");
  if (password.length < 14 || Buffer.byteLength(password) > 72)
    throw Error(
      "Temporary password must be 14 characters or longer and at most 72 bytes.",
    );
  const hash = await hashPassword(password),
    db = getDb();
  await transaction(async () => {
    const change = await db
      .prepare(
        "UPDATE corporate_users SET password_hash=?,updated_at=? WHERE id=? AND role IN ('CEO_MD','CHAIRMAN') AND is_active=1",
      )
      .run(hash, Date.now(), id);
    if (!change.changes) throw Error("Account cannot be reset.");
    await db.prepare("DELETE FROM corporate_sessions WHERE user_id=?").run(id);
    await db
      .prepare(
        "INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",
      )
      .run("rotate:" + id, "1");
    await db
      .prepare(
        "INSERT INTO activity_logs(id,timestamp,action,user_id,module,target,status) VALUES(?,?,?,?,?,?,?)",
      )
      .run(
        randomUUID(),
        Date.now(),
        "ACCOUNT_RESET",
        guard.session.userId,
        "Security",
        id,
        "success",
      );
  });
  revalidatePath(path);
}
async function toggle(f: FormData) {
  "use server";
  const guard = await requirePermission("SETTINGS");
  if ("response" in guard || guard.session.role !== "FOUNDER")
    throw Error("Access denied");
  const id = String(f.get("id")),
    active = f.get("active") === "1" ? 1 : 0,
    db = getDb();
  await transaction(async () => {
    const changed = await db
      .prepare(
        "UPDATE corporate_users SET is_active=?,updated_at=? WHERE id=? AND role IN ('CHAIRMAN','CEO_MD') AND (?=0 OR NOT EXISTS(SELECT 1 FROM corporate_users other WHERE other.id<>corporate_users.id AND other.role=corporate_users.role AND other.is_active=1))",
      )
      .run(active, Date.now(), id, active);
    if (!changed.changes) throw Error("Account cannot be modified");
    await db.prepare("DELETE FROM corporate_sessions WHERE user_id=?").run(id);
    await db
      .prepare(
        "INSERT INTO activity_logs(id,timestamp,action,user_id,module,target,status) VALUES(?,?,?,?,?,?,?)",
      )
      .run(
        randomUUID(),
        Date.now(),
        active ? "ACCOUNT_ENABLED" : "ACCOUNT_DISABLED",
        guard.session.userId,
        "Security",
        id,
        "success",
      );
  });
  revalidatePath(path);
}
export default async function Users() {
  const guard = await requirePermission("SETTINGS");
  if ("response" in guard) return <p>Access denied.</p>;
  const users = await getDb()
    .prepare("SELECT id,name,role,is_active FROM corporate_users ORDER BY name")
    .all();
  return (
    <section>
      <h1 className="text-3xl">Corporate users</h1>
      {users.map((u) => (
        <form key={String(u.id)} action={toggle} className="my-4">
          <strong>{String(u.name)}</strong> · {String(u.role)} ·{" "}
          {u.is_active ? "Active" : "Inactive"}
          {["CHAIRMAN", "CEO_MD"].includes(String(u.role)) && (
            <>
              <input type="hidden" name="id" value={String(u.id)} />
              <input
                type="hidden"
                name="active"
                value={u.is_active ? "0" : "1"}
              />
              <button className="ml-4 underline">
                {u.is_active ? "Disable access" : "Enable access"}
              </button>
            </>
          )}
        </form>
      ))}
      <h2>Executive password recovery</h2>
      <form action={recover} className="my-5 grid gap-3 border p-4">
        <label>
          Executive{" "}
          <select name="id" required>
            {users
              .filter(
                (u) =>
                  u.is_active &&
                  ["CEO_MD", "CHAIRMAN"].includes(String(u.role)),
              )
              .map((u) => (
                <option key={String(u.id)} value={String(u.id)}>
                  {String(u.name)}
                </option>
              ))}
          </select>
        </label>
        <label>
          Temporary password{" "}
          <input
            name="temporary"
            type="password"
            required
            minLength={14}
            autoComplete="new-password"
          />
        </label>
        <button className="cta">Reset password and revoke sessions</button>
      </form>
      <h2>Role permissions</h2>
      {await Promise.all(
        (["CHAIRMAN", "CEO_MD"] as const).map(async (role) => {
          const allowed = await allowedModules(role);
          return (
            <form key={role} action={save} className="my-5 border p-4">
              <h3>{role}</h3>
              <input type="hidden" name="role" value={role} />
              {MODULES_FOR_ROLE.FOUNDER.filter((m) => m !== "SETTINGS").map(
                (m) => (
                  <label className="block" key={m}>
                    <input
                      type="checkbox"
                      name={m}
                      defaultChecked={allowed.includes(m)}
                    />{" "}
                    {m.replaceAll("_", " ")}
                  </label>
                ),
              )}
              <button className="cta mt-3">Save permissions</button>
            </form>
          );
        }),
      )}
    </section>
  );
}
