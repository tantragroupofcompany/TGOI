const safe = {
  400: "Invalid request.",
  401: "Authentication required.",
  403: "Forbidden.",
  409: "The request conflicts with the current record.",
  500: "The operation could not be completed.",
  503: "Service temporarily unavailable.",
} as const;
export class ApiError extends Error {
  readonly status: keyof typeof safe;
  constructor(status: keyof typeof safe, internal?: string) {
    super(internal ?? safe[status]);
    this.status = status;
  }
}
export function classifyError(err: unknown) {
  const code =
    err && typeof err === "object" && "code" in err ? String(err.code) : "";
  const sqlite =
    code === "ERR_SQLITE_ERROR" &&
    err &&
    typeof err === "object" &&
    "errcode" in err
      ? Number(err.errcode)
      : 0;
  const status =
    err instanceof ApiError
      ? err.status
      : ["23505", "23503", "40001", "40P01", "TG409"].includes(code) ||
          [787, 1555, 2067].includes(sqlite)
        ? 409
        : (sqlite & 255) === 5 ||
            /^(08[A-Z0-9]{3}|57P0[123]|53300|42P01|ENOTFOUND|ECONNREFUSED|ECONNRESET|ETIMEDOUT|EAI_AGAIN)$/.test(
              code,
            )
          ? 503
          : 500;
  return { status, message: safe[status] };
}
