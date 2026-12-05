import { readObject } from "@/lib/storage/objects";
import { requirePermission } from "@/lib/auth/guards";
import { getDb } from "@/lib/db";
import { randomUUID } from "node:crypto";
export async function GET(
  _: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const g = await requirePermission("EMPLOYMENT_MANAGEMENT");
  if ("response" in g) return g.response;
  const { id } = await params,
    db = getDb(),
    r = await db.prepare("SELECT resume FROM applications WHERE id=?").get(id);
  if (!(r?.resume instanceof Uint8Array))
    return new Response(null, { status: 404 });
  await db
    .prepare(
      "INSERT INTO activity_logs(id,timestamp,action,user_id,target,module,status) VALUES(?,?,?,?,?,?,?)",
    )
    .run(
      randomUUID(),
      Date.now(),
      "RESUME_DOWNLOADED",
      g.session.userId,
      id,
      "Applications",
      "success",
    );
  return new Response(
    new Uint8Array(
      r.resume.length ? r.resume : await readObject("resumes/" + id + ".txt"),
    ),
    {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Content-Disposition": 'attachment; filename="resume.txt"',
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    },
  );
}
