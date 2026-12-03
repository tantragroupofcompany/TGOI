import "server-only";
import { getDb } from "@/lib/db";
import { createHash } from "node:crypto";
const key = (ip: string) =>
  "login:" + createHash("sha256").update(ip).digest("hex");
export function isRateLimited(ip: string) {
  const row = getDb()
    .prepare("SELECT count FROM submission_limits WHERE bucket=? AND start>?")
    .get(key(ip), Date.now() - 900000);
  return Number(row?.count || 0) >= 10;
}
export function recordAttempt(ip: string) {
  const db = getDb(),
    now = Date.now();
  db.prepare("DELETE FROM submission_limits WHERE start<=?").run(now - 900000);
  db.prepare(
    "INSERT INTO submission_limits VALUES(?,?,1) ON CONFLICT(bucket) DO UPDATE SET count=count+1",
  ).run(key(ip), now);
}
export function resetAttempts(ip: string) {
  getDb().prepare("DELETE FROM submission_limits WHERE bucket=?").run(key(ip));
}
