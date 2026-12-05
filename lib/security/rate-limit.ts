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

// Reserve before bcrypt so simultaneous requests share one account budget,
// regardless of network address or whether the user supplied email or username.
export async function reserveAccountAttempt(id: string) {
  const now = Date.now(),
    cutoff = now - 900000;
  const result = await getDb()
    .prepare(
      `INSERT INTO submission_limits(bucket,start,count) VALUES(?,?,1)
 ON CONFLICT(bucket) DO UPDATE SET count=CASE WHEN submission_limits.start<=? THEN 1 ELSE submission_limits.count+1 END,
 start=CASE WHEN submission_limits.start<=? THEN excluded.start ELSE submission_limits.start END
 WHERE submission_limits.start<=? OR submission_limits.count<5`,
    )
    .run("executive:" + id, now, cutoff, cutoff, cutoff);
  return result.changes === 1;
}
export async function clearAccountAttempts(id: string) {
  await getDb()
    .prepare("DELETE FROM submission_limits WHERE bucket=?")
    .run("executive:" + id);
}
