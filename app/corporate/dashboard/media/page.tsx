import { readdir } from "node:fs/promises";
import MediaLibrary from "@/components/corporate/MediaLibrary";
import { pageHasModulePermission } from "@/lib/auth/guards";
export default async function Media() {
  if (!(await pageHasModulePermission("COMPANY_MANAGEMENT")))
    return <p>Access denied.</p>;
  const files = (await readdir("public/uploads"))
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
