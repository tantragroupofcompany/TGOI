import "server-only";
import { getDb } from "@/lib/db";
import { createHash } from "node:crypto";
const key = (ip: string) =>
  "login:" + createHash("sha256").update(ip).digest("hex");
export async function isRateLimited(ip: string) {
  const row = await getDb()
    .prepare("SELECT count FROM submission_limits WHERE bucket=? AND start>?")
    .get(key(ip), Date.now() - 900000);
  return Number(row?.count || 0) >= 10;
}
export async function recordAttempt(ip: string) {
  const db = getDb(),
    now = Date.now();
  await db
    .prepare("DELETE FROM submission_limits WHERE start<=?")
    .run(now - 900000);
  await db
    .prepare(
      "INSERT INTO submission_limits VALUES(?,?,1) ON CONFLICT(bucket) DO UPDATE SET count=submission_limits.count+1",
    )
    .run(key(ip), now);
}
export async function resetAttempts(ip: string) {
  await getDb()
    .prepare("DELETE FROM submission_limits WHERE bucket=?")
    .run(key(ip));
}
