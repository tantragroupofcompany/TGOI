import { backendEnabled } from "@/lib/backend-mode";
import { getDb } from "@/lib/db";
import { objectStorage, readObject } from "@/lib/storage/objects";
export async function GET(
  _: Request,
  { params }: { params: Promise<{ name: string }> },
) {
  const { name } = await params;
  if (
    !backendEnabled() ||
    !/^[\w-]+\.(webp|png|jpe?g|gif)$/.test(name) ||
    !objectStorage()
  )
    return new Response(null, { status: 404 });
  const key = "images/" + name,
    record = await getDb()
      .prepare("SELECT mime FROM media_assets WHERE key=? AND lifecycle='active'")
      .get(key);
  if (!record) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(await readObject(key)), {
    headers: {
      "Content-Type": String(record.mime),
      "Cache-Control": "public,max-age=300",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
