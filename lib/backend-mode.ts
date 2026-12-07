// Used only by the server, Edge middleware and the local operator diagnostic.
// Return setting names, never their values.
export function backendIssues(): string[] {
  const issues: string[] = [];
  if (process.env.TGOI_BACKEND_ENABLED !== "1")
    issues.push("TGOI_BACKEND_ENABLED");
  const code = process.env.CORPORATE_ACCESS_CODE?.trim();
  if (!code || code === "replace_with_secure_value")
    issues.push("CORPORATE_ACCESS_CODE");
  const raw = process.env.DATABASE_URL || "";
  let valid = false;
  if (/^postgres(?:ql)?:\/\//.test(raw)) {
    try {
      const url = new URL(raw);
      valid = process.env.VERCEL
        ? verifiedTarget(raw, process.env.TGOI_DB_TARGET)
        : !!(url.hostname || url.searchParams.get("host")?.startsWith("/"));
    } catch {
      /* Report only the setting name. */
    }
  } else if (raw && !process.env.VERCEL) {
    valid = raw.startsWith("file:") || !raw.includes(":");
  }
  if (!valid) issues.push("DATABASE_URL");
  if (process.env.VERCEL) {
    if (process.env.STORAGE_PROVIDER !== "s3") issues.push("STORAGE_PROVIDER");
    if (!process.env.STORAGE_BUCKET?.trim()) issues.push("STORAGE_BUCKET");
  }
  return issues;
}
export function backendEnabled() {
  return backendIssues().length === 0;
}
export function corporateAuthIssues() {
  const issues = backendIssues();
  const enabled = process.env.TGOI_CORPORATE_AUTH_ENABLED;
  if (enabled !== undefined && enabled !== "1")
    issues.push("TGOI_CORPORATE_AUTH_ENABLED");
  return issues;
}
export function corporateAuthEnabled() {
  return corporateAuthIssues().length === 0;
}

// Pin a credential-free authority and database independently of the secret URL.
// Only permit the TLS mode option: pg also understands options that override
// host, database and SSL configuration in a connection string.
export function verifiedTarget(
  raw: string,
  target: string | undefined,
): boolean {
  try {
    const u = new URL(raw);
    return (
      ["postgres:", "postgresql:"].includes(u.protocol) &&
      /^[a-z0-9.-]+$/i.test(u.hostname) &&
      /^[\/][A-Za-z0-9_-]+$/.test(u.pathname) &&
      Boolean(u.username) &&
      !u.hash &&
      u.search === "?sslmode=verify-full" &&
      target === u.host + u.pathname &&
      process.env.NODE_TLS_REJECT_UNAUTHORIZED !== "0"
    );
  } catch {
    return false;
  }
}
