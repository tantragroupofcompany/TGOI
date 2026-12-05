import { NextRequest, NextResponse } from "next/server";
import {
  guardModule,
  actorOf,
  ok,
  fail,
  handleAction,
} from "@/lib/api/helpers";
import {
  updateCompany,
  archiveCompany,
  companyHistory,
} from "@/lib/content/store";

export const runtime = "nodejs";

function getId(req: NextRequest): string {
  return req.nextUrl.pathname.split("/").pop() ?? "";
}

/** PATCH /api/corporate/companies/[id] — update a company. */
export async function PATCH(req: NextRequest): Promise<NextResponse> {
  const guarded = await guardModule("COMPANY_MANAGEMENT");
  if (guarded.response) return guarded.response;

  return handleAction(async () => {
    const body: unknown = await req.json().catch(() => null);
    const updated = await updateCompany(
      getId(req),
      body,
      actorOf(guarded.session),
    );
    if (!updated) return fail("Company not found.", 404);
    return ok(updated);
  });
}

/** Keep the existing confirmed DELETE endpoint; retain the row and its links. */
export async function DELETE(req: NextRequest): Promise<NextResponse> {
  const guard = await guardModule("COMPANY_MANAGEMENT");
  if (guard.response) return guard.response;
  if (guard.session.role !== "FOUNDER")
    return fail("Founder authorization required.", 403);
  if (req.nextUrl.searchParams.get("confirm") !== "true")
    return fail("Archive requires confirmation.");
  const body = await req.json().catch(() => null);
  return handleAction(async () =>
    ok({
      archived: await archiveCompany(
        getId(req),
        typeof body?.reason === "string" ? body.reason : "",
        actorOf(guard.session),
      ),
    }),
  );
}
export async function GET(req: NextRequest) {
  const guard = await guardModule("COMPANY_MANAGEMENT");
  if (guard.response) return guard.response;
  return handleAction(async () => ok(await companyHistory(getId(req))));
}
