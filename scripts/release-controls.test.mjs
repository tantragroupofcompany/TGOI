import assert from "node:assert/strict";
import test from "node:test";
import { verifiedTarget } from "../lib/backend-mode.ts";
import { classifyError, ApiError } from "../lib/api/errors.ts";
import { isCorporateRole, hasPermission } from "../lib/auth/permissions.ts";
test("production target is separately pinned and requires verified TLS", () => {
  const target = "db.example.invalid:5432/tgoi",
    raw = "postgresql://operator@" + target;
  assert.equal(verifiedTarget(raw + "?sslmode=verify-full", target), true);
  for (const suffix of [
    "",
    "?sslmode=require",
    "?sslmode=verify-ca",
    "?sslmode=disable",
    "?sslmode=verify-full&host=elsewhere",
    "?sslmode=verify-full&sslmode=disable",
  ])
    assert.equal(verifiedTarget(raw + suffix, target), false);
  assert.equal(
    verifiedTarget(raw + "?sslmode=verify-full", "db.example.invalid/other"),
    false,
  );
  assert.equal(verifiedTarget("file:/tmp/test.db", target), false);
});
test("API error categories redact details", () => {
  for (const [err, status] of [
    [new ApiError(400, "internal"), 400],
    [new ApiError(401, "internal"), 401],
    [new ApiError(403, "internal"), 403],
    [{ code: "23505" }, 409],
    [{ code: "ERR_SQLITE_ERROR", errcode: 2067 }, 409],
    [{ code: "ERR_SQLITE_ERROR", errcode: 5 }, 503],
    [new Error("internal"), 500],
    [{ code: "ECONNREFUSED" }, 503],
  ]) {
    assert.equal(classifyError(err).status, status);
    assert.ok(!classifyError(err).message.includes("internal"));
  }
});
test("legacy roles have no permissions", () => {
  for (const role of ["CEO", "MD"]) {
    assert.equal(isCorporateRole(role), false);
    assert.equal(hasPermission(role, "COMPANY_MANAGEMENT"), false);
  }
});
