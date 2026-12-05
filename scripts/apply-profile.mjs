import { operatorDb } from "./operator-db.mjs";
import { readFileSync } from "node:fs";
if (!process.env.DATABASE_URL) throw Error("Specify the backed-up database.");
const db = await operatorDb(process.env.DATABASE_URL);
try {
  await db.exec("BEGIN IMMEDIATE");
  await db.exec(
    readFileSync(
      new URL("../migrations/002-official-profile.sql", import.meta.url),
      "utf8",
    ),
  );
  await db.exec(
    readFileSync(
      new URL("../migrations/004-approved-identity.sql", import.meta.url),
      "utf8",
    ),
  );
  await db.exec("COMMIT");
} catch (e) {
  await db.exec("ROLLBACK");
  throw e;
} finally {
  await db.close();
}
