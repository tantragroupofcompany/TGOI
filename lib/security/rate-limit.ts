import "server-only";
import { createHash } from "node:crypto";
import { getDb } from "@/lib/db";
const hash = (key: string) => createHash("sha256").update(key).digest("hex");
export async function consumeAttempt(key: string, limit = 10) {
  const db = await getDb(),
    now = Date.now();
  await db.prepare("DELETE FROM throttles WHERE expires<=?").run(now);
  const row = await db
    .prepare(
      "INSERT INTO throttles VALUES (?,1,?) ON CONFLICT(key) DO UPDATE SET count=count+1 RETURNING count",
    )
    .get(hash(key), now + 900000);
  return Number(row.count) <= limit;
}
export async function resetAttempts(key: string) {
  await (await getDb())
    .prepare("DELETE FROM throttles WHERE key=?")
    .run(hash(key));
}
