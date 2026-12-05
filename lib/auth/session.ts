import "server-only";
import { corporateAuthEnabled } from "@/lib/backend-mode";
import { getDb } from "@/lib/db";
import { isCorporateRole } from "@/lib/auth/permissions";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import type { CorporateRole } from "@/lib/auth/permissions";
import {
  CORPORATE_SESSION_COOKIE,
  SESSION_REFRESH_WINDOW_MS,
  SESSION_TTL_MS,
} from "@/lib/auth/constants";

/**
 * Secure corporate sessions.
 *
 * Design: opaque random session tokens stored in a server-side session store,
 * delivered to the browser only inside an HttpOnly, SameSite cookie. This
 * intentionally avoids stateless JWTs / Base64-encoded payloads and (unlike a
 * stateless cookie) lets us genuinely invalidate a session on logout.
 *
 * Phase 3 hosts the store in memory (single instance). The store interface is
 * deliberately small so it can be swapped for a database-backed or Redis store
 * in Phase 4/5 without changing authentication logic.
 */

export interface CorporateSession {
  userId: string;
  name: string;
  role: CorporateRole;
  email: string;
  createdAt: number;
  expiresAt: number;
}

function digest(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

/** Generate a cryptographically random opaque session token. */
function generateToken(): string {
  return randomBytes(32).toString("hex");
}

function serializeCookie(token: string, maxAgeSeconds: number): string {
  const parts = [
    `${CORPORATE_SESSION_COOKIE}=${token}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
  ];
  if (process.env.NODE_ENV === "production") {
    parts.push("Secure");
  }
  parts.push(`Max-Age=${Math.floor(maxAgeSeconds)}`);
  return parts.join("; ");
}

/**
 * Store a session digest in the database and set the HttpOnly cookie. Returns the token.
 */
export async function createSession(input: {
  userId: string;
  name: string;
  role: CorporateRole;
  email: string;
}): Promise<string> {
  const token = generateToken();
  const issuedAt = Date.now();
  const db = getDb();
  await db
    .prepare("DELETE FROM corporate_sessions WHERE expires_at <= ?")
    .run(issuedAt);
  await db
    .prepare(
      "INSERT INTO corporate_sessions(digest,user_id,created_at,expires_at) VALUES(?,?,?,?)",
    )
    .run(digest(token), input.userId, issuedAt, issuedAt + SESSION_TTL_MS);

  const cookieStore = await cookies();
  cookieStore.set(CORPORATE_SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_MS / 1000,
  });

  return token;
}

/**
 * Read the current session from the request cookie and validate it.
 * Applies a sliding expiration — a still-valid session refreshes its
 * expiry on active use.
 */
export async function getSession(): Promise<CorporateSession | null> {
  if (!corporateAuthEnabled()) return null;
  const cookieStore = await cookies();
  const token = cookieStore.get(CORPORATE_SESSION_COOKIE)?.value;
  if (!token) return null;

  const db = getDb();
  const key = digest(token);
  const now = Date.now();
  const row = await db
    .prepare(
      `SELECT u.id,u.name,u.email,u.role,s.created_at,s.expires_at
    FROM corporate_sessions s JOIN corporate_users u ON u.id=s.user_id
    WHERE s.digest=? AND s.expires_at>? AND u.is_active=1`,
    )
    .get(key, now);
  if (!row || !isCorporateRole(row.role)) return null;
  let expiresAt = Number(row.expires_at);
  if (expiresAt - now <= SESSION_REFRESH_WINDOW_MS) {
    expiresAt = now + SESSION_TTL_MS;
    await db
      .prepare("UPDATE corporate_sessions SET expires_at=? WHERE digest=?")
      .run(expiresAt, key);
  }
  return {
    userId: String(row.id),
    name: String(row.name),
    email: String(row.email || ""),
    role: row.role,
    createdAt: Number(row.created_at),
    expiresAt,
  };
}

/**
 * Invalidates a session (if present) and clears the authentication cookie.
 * Used by both logout and any forced-session-removal flows.
 */
export async function destroySession(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(CORPORATE_SESSION_COOKIE)?.value;
  if (token) {
    await getDb()
      .prepare("DELETE FROM corporate_sessions WHERE digest=?")
      .run(digest(token));
  }
  cookieStore.set(CORPORATE_SESSION_COOKIE, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

export { serializeCookie };
