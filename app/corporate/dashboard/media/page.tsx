import { getDb } from "@/lib/db";
import { objectStorage } from "@/lib/storage/objects";
import { readdir } from "node:fs/promises";
import MediaLibrary from "@/components/corporate/MediaLibrary";
import { pageHasModulePermission } from "@/lib/auth/guards";
export default async function Media() {
  if (!(await pageHasModulePermission("COMPANY_MANAGEMENT")))
    return <p>Access denied.</p>;
  const files = objectStorage()
    ? (
        await getDb()
          .prepare(
            "SELECT key FROM media_assets WHERE key LIKE 'images/%' AND lifecycle<>'deleted' ORDER BY created_at DESC",
          )
          .all()
      ).map((r) => String(r.key).slice(7))
    : (await readdir("public/uploads"))
        .filter((f) => /\.(png|jpg|webp|gif)$/i.test(f))
        .sort()
        .reverse();
  return (
    <section>
      <h1 className="text-3xl mb-5">Media library</h1>
      <MediaLibrary assets={files.map((f) => "/uploads/" + f)} />
    </section>
  );
}
