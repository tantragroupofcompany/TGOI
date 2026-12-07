import { classifyError } from "@/lib/api/errors";
import { governanceReady } from "@/lib/db/governance-ready";
import { NextRequest, NextResponse } from "next/server";
import { validateCorporateLoginInput } from "@/lib/validation/corporate";
import { authenticateCorporateUser } from "@/lib/auth/corporate-auth";
import bcrypt from "bcryptjs";
import { randomUUID } from "node:crypto";
import { getDb, transaction } from "@/lib/db";
import { createSession } from "@/lib/auth/session";
import { reserveIpAttempt, resetAttempts } from "@/lib/security/rate-limit";
import { GENERIC_LOGIN_ERROR } from "@/lib/auth/constants";

export const runtime = "nodejs";

function getIp(req: NextRequest): string {
  return (
    (process.env.VERCEL ? req.headers.get("x-vercel-forwarded-for") : null) ||
    "local"
  );
}

export async function POST(req: NextRequest) {
  try {
    return await login(req);
  } catch (err) {
    const { message, status } = classifyError(err);
    console.error("Corporate login service could not complete a request.");
    return NextResponse.json({ error: message }, { status });
  }
}
async function login(req: NextRequest) {
  const ip = getIp(req);

  // Reasonable brute-force protection.
  if (!(await reserveIpAttempt(ip))) {
    return NextResponse.json(
      { error: "Too many login attempts. Please try again later." },
      { status: 429 },
    );
  }

  if (!(await governanceReady()))
    return NextResponse.json(
      { error: "Sign-in service unavailable. Please try again later." },
      { status: 503 },
    );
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

  // Create the secure HttpOnly session and only then succeed.
  const db = getDb(),
    key = "rotate:" + result.userId;
  const needsChange = await db
    .prepare("SELECT value FROM settings WHERE key=?")
    .get(key);
  const replacement = (body as Record<string, unknown>).newPassword;
  if (
    needsChange &&
    (typeof replacement !== "string" ||
      replacement.length < 14 ||
      Buffer.byteLength(replacement) > 72 ||
      replacement === validated.data.password)
  )
    return NextResponse.json(
      {
        changeRequired: true,
        error:
          "Choose a new password of at least 14 characters (maximum 72 bytes).",
      },
      { status: 428 },
    );
  const hash = needsChange
    ? await bcrypt.hash(replacement as string, 12)
    : null;
  const issued = await transaction(async () => {
    // The conditional write also locks the account against concurrent reset or deactivation.
    const claimed = await db
      .prepare(
        "UPDATE corporate_users SET password_hash=?,last_login_at=? WHERE id=? AND password_hash=? AND is_active=1",
      )
      .run(
        hash || result.authenticatedHash,
        Date.now(),
        result.userId,
        result.authenticatedHash,
      );
    if (!claimed.changes) return false;
    if (hash) {
      await db.prepare("DELETE FROM settings WHERE key=?").run(key);
      await db
        .prepare("DELETE FROM corporate_sessions WHERE user_id=?")
        .run(result.userId);
      await db
        .prepare(
          "INSERT INTO activity_logs(id,timestamp,action,module,target,status) VALUES(?,?,?,?,?,?)",
        )
        .run(
          randomUUID(),
          Date.now(),
          "FIRST_PASSWORD_CHANGED",
          "Security",
          result.userId,
          "success",
        );
    }
    await db
      .prepare(
        "INSERT INTO activity_logs(id,timestamp,action,user_id,module,status) VALUES(?,?,?,?,?,?)",
      )
      .run(
        randomUUID(),
        Date.now(),
        "LOGIN_SUCCESS",
        result.userId,
        "Security",
        "success",
      );
    await createSession(result);
    return true;
  });
  if (!issued)
    return NextResponse.json({ error: GENERIC_LOGIN_ERROR }, { status: 401 });
  await resetAttempts(ip);

  return NextResponse.json({
    ok: true,
    user: {
      name: result.name,
      role: result.role,
    },
  });
}
