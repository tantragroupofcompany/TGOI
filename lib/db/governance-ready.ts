import { governanceColumns, runtimeGrants } from "./governance-queries";
import "server-only";
import { getDb } from "./index";

export async function governanceReady() {
  const db = getDb();
  // Resolves every required column even when the table is empty.
  await db.prepare(governanceColumns).all();
  if (!/^postgres(?:ql)?:/.test(process.env.DATABASE_URL ?? "")) {
    const version = await db.prepare("PRAGMA user_version").get();
    const triggers = await db
      .prepare(
        "SELECT count(*) AS n FROM sqlite_master WHERE tbl_name='companies' AND type='trigger' AND name IN ('shoptantra_keep','shoptantra_visible','shoptantra_no_replace')",
      )
      .get();
    return version?.user_version === 6 && triggers?.n === 3;
  }
  return Boolean(await db.prepare(runtimeGrants).get());
}
