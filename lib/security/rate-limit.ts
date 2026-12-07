import "server-only";
import { getDb } from "@/lib/db";
import { createHash } from "node:crypto";
const key = (ip: string) =>
  "login:" + createHash("sha256").update(ip).digest("hex");
export async function reserveIpAttempt(ip: string) {
  const now = Date.now();
  await getDb().prepare("DELETE FROM submission_limits WHERE start<=? AND bucket LIKE 'login:%'").run(now - 900000);
  return reserve(key(ip), 10);
}
export async function resetAttempts(ip: string) {
  await getDb()
    .prepare("DELETE FROM submission_limits WHERE bucket=?")
    .run(key(ip));
}

// Reserve before bcrypt so simultaneous requests share one account budget,
// regardless of network address or whether the user supplied email or username.
export const reserveAccountAttempt = (id: string) => reserve("executive:" + id, 5);
async function reserve(bucket: string, limit: number) {
  const now = Date.now(),
    cutoff = now - 900000;
  const result = await getDb()
    .prepare(
      `INSERT INTO submission_limits(bucket,start,count) VALUES(?,?,1)
 ON CONFLICT(bucket) DO UPDATE SET count=CASE WHEN submission_limits.start<=? THEN 1 ELSE submission_limits.count+1 END,
 start=CASE WHEN submission_limits.start<=? THEN excluded.start ELSE submission_limits.start END
 WHERE submission_limits.start<=? OR submission_limits.count<?`,
    )
    .run(bucket, now, cutoff, cutoff, cutoff, limit);
  return result.changes === 1;
}
export async function clearAccountAttempts(id: string) {
  await getDb()
    .prepare("DELETE FROM submission_limits WHERE bucket=?")
    .run("executive:" + id);
}
