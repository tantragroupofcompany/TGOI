// Offline cutover: pass an integrity-checked, v4 SQLite snapshot. Never point this tool at a live writer.
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { Client } from "pg";
import assert from "node:assert/strict";
import { operatorTarget } from "./operator-target.mjs";
const target=operatorTarget();
const path = process.argv[2];
if (!path || !/^postgres(?:ql)?:\/\//.test(process.env.DATABASE_URL || ""))
  throw Error(
    "Supply a SQLite snapshot path and PostgreSQL DATABASE_URL via secure environment.",
  );
const src = new DatabaseSync(path, { readOnly: true });
const pg = new Client({ connectionString: target });
const schema = readFileSync(
  new URL("../migrations/001-postgres.sql", import.meta.url),
  "utf8",
);
const tables = [...schema.matchAll(/CREATE TABLE (\w+)/g)]
  .map((m) => m[1])
  .filter((t) => t !== "media_assets");
const quote = (s) => '"' + s.replaceAll('"', '""') + '"';
let connected = false;
try {
  src.exec("BEGIN");
  assert.equal(
    src.prepare("PRAGMA integrity_check").get().integrity_check,
    "ok",
  );
  assert.equal(src.prepare("PRAGMA foreign_key_check").all().length, 0);
  const version = src.prepare("PRAGMA user_version").get().user_version;
  assert.ok([4, 5, 6].includes(version), "Expected a verified v4–v6 snapshot");
  const governance = readFileSync(
    new URL("../migrations/003-company-governance.sql", import.meta.url),
    "utf8",
  );
  assert.deepEqual(
    src
      .prepare(
        "SELECT name FROM sqlite_schema WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
      )
      .all()
      .map((r) => r.name),
    [...tables].sort(),
    "Unrecognized source schema; inspect before import.",
  );
  await pg.connect();
  connected = true;
  await pg.query("BEGIN");
  await pg.query("SET LOCAL search_path TO public");
  // Plain CREATE (no IF NOT EXISTS) makes collisions fail without changing pre-existing objects.
  await pg.query(schema);
  // Legacy images are loaded after the verified row import. Install the guards
  // after copying rows, before commit; never disable triggers on a live store.
  const parts = governance.split("-- end governance columns (offline importer boundary)");
  assert.equal(parts.length, 2);
  if (version >= 5) await pg.query(parts[0]);
  for (const t of tables) {
    const cols = src
      .prepare("pragma table_info(" + quote(t) + ")")
      .all()
      .map((c) => c.name);
    const targetCols = (
      await pg.query(
        "SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name=$1 ORDER BY ordinal_position",
        [t],
      )
    ).rows.map((r) => r.column_name);
    assert.deepEqual(
      [...cols].sort(),
      targetCols.sort(),
      "Schema mismatch in " + t,
    );
    let n = 0;
    const sql =
      "INSERT INTO " +
      quote(t) +
      " (" +
      cols.map(quote) +
      ") VALUES (" +
      cols.map((_, i) => "$" + (i + 1)) +
      ") RETURNING *";
    for (const row of src.prepare("SELECT * FROM " + quote(t)).iterate()) {
      const {
        rows: [actual],
      } = await pg.query(
        sql,
        cols.map((k) => row[k]),
      );
      for (const k of cols) {
        const v = row[k],
          a = actual[k];
        if (v instanceof Uint8Array) {
          if (!Buffer.from(v).equals(a)) throw Error("Binary content mismatch");
        } else if (typeof v === "number" ? String(v) !== String(a) : v !== a)
          throw Error("Column verification failed: " + t + "." + k);
      }
      n++;
    }
    if (
      Number(
        (await pg.query("select count(*) as n from " + quote(t))).rows[0].n,
      ) !== n
    )
      throw Error("Record count mismatch");
    console.log(t + ": " + n + " verified");
  }
  await pg.query(version === 4 ? governance : parts[1]);
  await pg.query("COMMIT");
  console.log("Committed verified import.");
} catch (e) {
  if (connected) await pg.query("ROLLBACK").catch(() => {});
  console.error("Migration aborted:", e.code || e.name);
  process.exitCode = 1;
} finally {
  src.close();
  await pg.end();
}
