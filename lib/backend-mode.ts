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
        ? !!url.hostname && url.searchParams.get("sslmode") === "verify-full"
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
