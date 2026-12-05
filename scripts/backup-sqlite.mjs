// Run on the authoritative host. Never publish these files as build artifacts.
import { DatabaseSync } from "node:sqlite";
import { mkdirSync, mkdtempSync, chmodSync } from "node:fs";
import { join, resolve } from "node:path";
const [source, destination] = process.argv.slice(2);
if (!source || !destination)
  throw Error("Supply source DB and a private backup directory.");
process.umask(0o077);
mkdirSync(destination, { recursive: true, mode: 0o700 });
const file = join(
  mkdtempSync(join(resolve(destination), "snapshot-")),
  "source.db",
);
const db = new DatabaseSync(source, { readOnly: true });
try {
  db.prepare("VACUUM INTO ?").run(file);
} finally {
  db.close();
}
chmodSync(file, 0o600);
const copy = new DatabaseSync(file, { readOnly: true });
try {
  if (
    copy.prepare("PRAGMA integrity_check").get().integrity_check !== "ok" ||
    copy.prepare("PRAGMA foreign_key_check").all().length
  )
    throw Error("Snapshot verification failed.");
  console.log(file);
} finally {
  copy.close();
}
