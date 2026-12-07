import { operatorDb } from "./operator-db.mjs";
import { verifiedTarget } from "../lib/backend-mode.ts";
import { realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import { relative } from "node:path";
export function operatorTarget() {
  const raw = process.env.DATABASE_URL ?? "";
  if (process.argv.includes("--local-fixture")) {
    if (process.env.VERCEL) throw Error("Fixture mode is forbidden on Vercel.");
    try {
      if (
        /^tgoi-smoke-[\w-]+\/test\.db$/.test(
          relative(realpathSync(tmpdir()), realpathSync(raw)),
        )
      )
        return raw;
    } catch {
      /* A PostgreSQL fixture is not a file. */
    }
    try {
      const u = new URL(raw);
      if (
        u.protocol === "postgresql:" &&
        u.hostname === "localhost" &&
        /^\/tgoi_smoke_[a-f0-9]{16}$/.test(u.pathname) &&
        [...u.searchParams].length === 1 &&
        u.searchParams.get("host") === process.env.TGOI_TEST_PG_SOCKET &&
        process.env.TGOI_TEST_PG_SOCKET?.startsWith("/")
      )
        return raw;
    } catch {
      /* Reject unrecognized targets. */
    }
  } else if (verifiedTarget(raw, process.env.TGOI_DB_TARGET)) return raw;
  throw Error(
    "Unverified database target. Check DATABASE_URL and TGOI_DB_TARGET.",
  );
}
export const validUsername = (name) =>
  typeof name === "string" && /^\w[\w.-]{1,63}$/.test(name);

export async function openOperatorDb(target) {
  let db;
  try {
    db = await operatorDb(target);
    if (!process.argv.includes("--local-fixture")) {
      const info = await db.prepare("SELECT current_database() AS name").get();
      if (info.name !== new URL(target).pathname.slice(1)) throw Error();
    }
    return db;
  } catch {
    if (db) await db.close();
    throw Error("Could not verify the configured database connection.");
  }
}

export async function reconcileIdentities(db) {
  const role = await db
    .prepare(
      "SELECT role FROM corporate_users WHERE role IN ('FOUNDER','CEO_MD','CHAIRMAN') GROUP BY role HAVING count(*)>1 LIMIT 1",
    )
    .get();
  const alias = await db
    .prepare(
      "SELECT lower(username) FROM corporate_users WHERE username IS NOT NULL GROUP BY lower(username) HAVING count(*)>1 LIMIT 1",
    )
    .get();
  if (role || alias)
    throw Error(
      "Historical account collision; operator reconciliation required.",
    );
}
