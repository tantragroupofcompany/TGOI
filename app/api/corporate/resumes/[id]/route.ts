import { requirePermission } from "@/lib/auth/guards";
import { getDb } from "@/lib/db";
export async function GET(
  _: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requirePermission("EMPLOYMENT");
  if ("response" in auth) return auth.response;
  const row = await (await getDb())
    .prepare("SELECT resume FROM applications WHERE id=?")
    .get((await params).id);
  if (!row) return new Response(null, { status: 404 });
  return new Response(row.resume as ArrayBuffer, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": "attachment; filename=resume.pdf",
      "Cache-Control": "private, no-store",
      "Content-Security-Policy": "sandbox",
    },
  });
}
