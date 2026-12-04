import { executiveAccount } from "./executives";
import { officialValue } from "@/data/official";
import "server-only";
import { cookies } from "next/headers";
import { randomBytes, createHash } from "node:crypto";
import { getDb } from "@/lib/db";
import { isCorporateRole, type CorporateRole } from "./permissions";
import {
  CORPORATE_SESSION_COOKIE as key,
  SESSION_TTL_MS as ttl,
  SESSION_REFRESH_WINDOW_MS as refresh,
} from "./constants";
export interface CorporateSession {
  userId: string;
  name: string;
  role: CorporateRole;
  email: string;
  createdAt: number;
  expiresAt: number;
}
const digest = (token: string) =>
  createHash("sha256").update(token).digest("hex");
export async function createSession(
  input: Pick<CorporateSession, "userId" | "name" | "role" | "email">,
) {
  const db = await getDb(),
    token = randomBytes(32).toString("hex"),
    now = Date.now();
  await db.prepare("DELETE FROM sessions WHERE expires<=?").run(now);
  await db
    .prepare("INSERT INTO sessions VALUES (?,?,?,?)")
    .run(digest(token), input.userId, now + ttl, now);
  (await cookies()).set(key, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: ttl / 1000,
  });
}
export async function getSession(): Promise<CorporateSession | null> {
  const token = (await cookies()).get(key)?.value;
  if (!token) return null;
  const db = await getDb(),
    hash = digest(token),
    now = Date.now();
  const row = await db
    .prepare(
      "SELECT u.id,u.username,u.name,u.email,u.role,s.created,s.expires FROM sessions s JOIN corporate_users u ON u.id=s.user_id WHERE s.digest=? AND s.expires>? AND u.is_active=1 AND NOT EXISTS (SELECT 1 FROM password_rotation r WHERE r.user_id=u.id)",
    )
    .get(hash, now);
  if (
    !row ||
    !executiveAccount(row.username, row.role) ||
    !isCorporateRole(row.role)
  )
    return null;
  let expires = Number(row.expires);
  if (expires - now <= refresh) {
    expires = now + ttl;
    await db
      .prepare("UPDATE sessions SET expires=? WHERE digest=?")
      .run(expires, hash);
  }
  return {
    userId: String(row.id),
    name: officialValue(String(row.name)),
    email: String(row.email ?? ""),
    role: row.role,
    createdAt: Number(row.created),
    expiresAt: expires,
  };
}
export async function destroySession() {
  const jar = await cookies(),
    token = jar.get(key)?.value;
  if (token)
    await (await getDb())
      .prepare("DELETE FROM sessions WHERE digest=?")
      .run(digest(token));
  jar.delete(key);
}
