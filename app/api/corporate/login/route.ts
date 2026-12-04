import { getDb } from "@/lib/db";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { getUserForLogin } from "@/lib/auth/users";
import { NextRequest, NextResponse } from "next/server";
import { validateCorporateLoginInput } from "@/lib/validation/corporate";
import { authenticateCorporateUser } from "@/lib/auth/corporate-auth";
import { createSession } from "@/lib/auth/session";
import { consumeAttempt, resetAttempts } from "@/lib/security/rate-limit";
import { GENERIC_LOGIN_ERROR } from "@/lib/auth/constants";

export const runtime = "nodejs";

function getIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-vercel-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "unknown";
  }
  return "local";
}

export async function POST(req: NextRequest) {
  const ip = getIp(req);

  // Reasonable brute-force protection.
  if (!(await consumeAttempt("login:" + ip))) {
    return NextResponse.json(
      { error: "Too many login attempts. Please try again later." },
      { status: 429 },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: GENERIC_LOGIN_ERROR }, { status: 400 });
  }

  // Input validation (server-side, never trusted client input).
  const validated = validateCorporateLoginInput(body);
  if (!validated.ok) {
    return NextResponse.json({ error: GENERIC_LOGIN_ERROR }, { status: 400 });
  }

  const result = await authenticateCorporateUser({
    accessCode: validated.data.accessCode,
    identifier: validated.data.identifier,
    password: validated.data.password,
    ip,
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 401 });
  }

  const db = await getDb();
  if (
    await db
      .prepare("SELECT 1 FROM password_rotation WHERE user_id=?")
      .get(result.userId)
  ) {
    const replacement = (body as Record<string, unknown>).replacement;
    if (
      typeof replacement !== "string" ||
      replacement.length < 14 ||
      Buffer.byteLength(replacement) > 72 ||
      replacement === validated.data.password
    )
      return NextResponse.json(
        {
          rotation: true,
          error: "Choose a new password (14–72 bytes) to continue.",
        },
        { status: 428 },
      );
    const original = await getUserForLogin(validated.data.identifier);
    if (
      !original ||
      !(await verifyPassword(validated.data.password, original.passwordHash))
    )
      return NextResponse.json({ error: GENERIC_LOGIN_ERROR }, { status: 401 });
    const changed = await db
      .prepare(
        "UPDATE corporate_users SET password_hash=? WHERE id=? AND password_hash=?",
      )
      .run(
        await hashPassword(replacement),
        result.userId,
        original.passwordHash,
      );
    if (!changed.rowsAffected)
      return NextResponse.json({ error: GENERIC_LOGIN_ERROR }, { status: 401 });
    await db
      .prepare("DELETE FROM password_rotation WHERE user_id=?")
      .run(result.userId);
  }
  // Create the secure HttpOnly session and only then succeed.
  await createSession({
    userId: result.userId,
    name: result.name,
    role: result.role,
    email: result.email,
  });
  await resetAttempts("login:" + ip);

  return NextResponse.json({
    ok: true,
    user: {
      name: result.name,
      role: result.role,
    },
  });
}
