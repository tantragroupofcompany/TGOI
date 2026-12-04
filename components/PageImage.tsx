import Image from "next/image";
import { getDb } from "@/lib/db";
export default async function PageImage({ page }: { page: string }) {
  const row = await getDb()
    .then((db) =>
      db
        .prepare("SELECT published FROM pages WHERE slug=?")
        .get(page + ":image"),
    )
    .catch(() => null);
  if (!row?.published) return null;
  return (
    <div className="mx-auto max-w-7xl px-4 py-6">
      <Image
        src={String(row.published)}
        alt={
          page === "home"
            ? "Tantra Group of Industries corporate feature"
            : "Tantra Group of Industries company feature"
        }
        width={1200}
        height={600}
        unoptimized
        className="h-auto w-full rounded-xl"
      />
    </div>
  );
}
