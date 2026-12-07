import { NextRequest, NextResponse } from "next/server";
import {
  guardModule,
  actorOf,
  ok,
  fail,
  handleAction,
} from "@/lib/api/helpers";
import { saveImage } from "@/lib/storage/uploads";
import { recordActivity } from "@/lib/security/activity-log";

export const runtime = "nodejs";

/**
 * POST /api/corporate/uploads
 * Validated image upload (PNG/JPEG/WebP/GIF, ≤2MB, magic-byte checked).
 * Returns a public URL path that management forms store in the database.
 */
export async function POST(req: NextRequest): Promise<NextResponse> {
  const guarded = await guardModule("COMPANY_MANAGEMENT");
  if (guarded.response) return guarded.response;

  return handleAction(async () => {
    const formData = await req.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return fail("No image file was provided.");
    }

    const stored = await saveImage(file);
    const actor = actorOf(guarded.session);
    await recordActivity("IMAGE_UPLOADED", actor.userId, {
      userName: actor.name,
      role: actor.role,
      module: "MEDIA",
      target: stored.fileName,
      status: "success",
    });

    return ok({ url: stored.url });
  });
}
export async function DELETE(req: NextRequest) {
  const guarded = await guardModule("BRANDING_MANAGEMENT");
  if (guarded.response) return guarded.response;
  const { objectStorage, deleteObject } = await import("@/lib/storage/objects");
  const { getDb, transaction } = await import("@/lib/db");
  const name = req.nextUrl.searchParams.get("name") || "";
  if (
    !objectStorage() ||
    !/^[\w-]+\.(webp|png|jpe?g|gif)$/.test(name) ||
    req.nextUrl.searchParams.get("confirm") !== "true"
  )
    return fail("Invalid deletion request.");
  const db = getDb(),
    key = "images/" + name;
  return handleAction(async () => {
    const refusal = await transaction(async () => {
      const asset = await db
        .prepare("SELECT lifecycle FROM media_assets WHERE key=? FOR UPDATE")
        .get(key);
      if (!asset || asset.lifecycle === "deleted")
        return fail("Asset not found.", 404);
      if (asset.lifecycle === "pending") return null;
      await db
        .prepare("UPDATE media_assets SET lifecycle='pending' WHERE key=?")
        .run(key);
      return null;
    });
    if (refusal) return refusal;
    // S3 deletion is idempotent. Retry the same request after a storage failure.
    try {
      await deleteObject(key);
    } catch {
      return fail("Storage temporarily unavailable; retry deletion.", 503);
    }
    await db
      .prepare("UPDATE media_assets SET lifecycle='deleted' WHERE key=?")
      .run(key);
    await recordActivity("IMAGE_DELETED", guarded.session.userId, {
      target: name,
      module: "MEDIA",
    });
    return ok({ deleted: true });
  });
}
