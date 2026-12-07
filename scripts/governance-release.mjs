// Existing PostgreSQL baseline only. Empty-target imports use migrate-postgres.mjs.
import { readFileSync } from "node:fs";
import { operatorTarget, openOperatorDb } from "./operator-target.mjs";
import {
  governanceColumns,
  runtimeGrants,
} from "../lib/db/governance-queries.ts";
const target = operatorTarget();
if (!/^postgres(?:ql)?:/.test(target)) throw Error("PostgreSQL required.");
const apply = process.argv.includes("--apply");
if (
  apply === process.argv.includes("--check-runtime") ||
  (apply && !process.argv.includes("--verified-backup"))
)
  throw Error(
    "Choose --check-runtime or --apply --verified-backup after restore rehearsal.",
  );
const db = await openOperatorDb(target);
try {
  await db.exec("BEGIN");
  await db.exec("SET LOCAL search_path TO public");
  if (apply) {
    await db.exec("SELECT pg_advisory_xact_lock(193455,3)");
    const ledger = await db
      .prepare("SELECT to_regclass('public.corporate_migrations') AS ledger")
      .get();
    if (!ledger.ledger)
      await db.exec(
        readFileSync(
          new URL("../migrations/003-company-governance.sql", import.meta.url),
          "utf8",
        ),
      );
    if (
      !(await db
        .prepare("SELECT 1 FROM corporate_migrations WHERE version=3")
        .get())
    )
      throw Error();
  }
  await db.exec(governanceColumns);
  if (!apply && !(await db.prepare(runtimeGrants).get())) throw Error();
  await db.exec("COMMIT");
  console.log(
    apply
      ? "Governance migration 003 recorded."
      : "Governance schema, triggers and runtime grants verified.",
  );
} catch {
  await db.exec("ROLLBACK");
  throw Error(
    "Governance check failed. Verify baseline, collisions, trigger state, schema ownership and runtime grants.",
  );
} finally {
  await db.close();
}
