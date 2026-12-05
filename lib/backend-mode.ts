// Shared by middleware and the server. Explicit opt-in prevents stale secrets
// from turning on persistence in a public-only deployment.
export function backendEnabled(): boolean {
  const url = process.env.DATABASE_URL;
  if (
    process.env.TGOI_BACKEND_ENABLED !== "1" ||
    !url ||
    !process.env.CORPORATE_ACCESS_CODE?.trim() ||
    process.env.CORPORATE_ACCESS_CODE === "replace_with_secure_value"
  )
    return false;

  if (/^postgres(?:ql)?:\/\//.test(url)) {
    try {
      const database = new URL(url);
      if (!process.env.VERCEL) {
        return Boolean(
          database.hostname ||
            database.searchParams.get("host")?.startsWith("/"),
        );
      }
      return (
        Boolean(database.hostname) &&
        database.searchParams.get("sslmode") === "verify-full" &&
        process.env.STORAGE_PROVIDER === "s3" &&
        Boolean(process.env.STORAGE_BUCKET?.trim())
      );
    } catch {
      return false;
    }
  }

  return !process.env.VERCEL && (url.startsWith("file:") || !url.includes(":"));
}
