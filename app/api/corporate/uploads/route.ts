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
  const { getDb } = await import("@/lib/db");
  const name = req.nextUrl.searchParams.get("name") || "";
  if (
    !objectStorage() ||
    !/^[\w-]+\.(webp|png|jpe?g|gif)$/.test(name) ||
    req.nextUrl.searchParams.get("confirm") !== "true"
  )
    return fail("Invalid deletion request.");
  const db = getDb(),
    url = "/uploads/" + name,
    key = "images/" + name;
  const used = await db
    .prepare(
      "SELECT id FROM companies WHERE logo=? OR image=? OR proposal LIKE ? UNION ALL SELECT id FROM leadership_members WHERE photo=? UNION ALL SELECT id FROM editorial WHERE image=? UNION ALL SELECT CAST(id AS TEXT) FROM branding WHERE logo_path=? OR favicon_path=? LIMIT 1",
    )
    .get(url, url, '%"' + url + '"%', url, url, url, url);
  if (used)
    return fail("Remove this image from its profile before deleting it.", 409);
  if (!(await db.prepare("SELECT key FROM media_assets WHERE key=?").get(key)))
    return fail("Asset not found.", 404);
  await deleteObject(key);
  await db.prepare("DELETE FROM media_assets WHERE key=?").run(key);
  await recordActivity("IMAGE_DELETED", guarded.session.userId, {
    target: name,
    module: "MEDIA",
  });
  return ok({ deleted: true });
}
