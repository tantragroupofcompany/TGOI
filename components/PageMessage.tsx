import { getDb } from "@/lib/db";
import { sections } from "@/lib/portal";
export default async function PageMessage({
  slug,
  section,
  children,
}: {
  slug: string;
  section?: string;
  children?: React.ReactNode;
}) {
  const row = await getDb()
    .then((db) =>
      db
        .prepare("SELECT published FROM pages WHERE slug=?")
        .get(section ? slug + ":" + section : slug),
    )
    .catch(() => null);
  if (!row?.published && slug !== "announcements") return children ?? null;
  return (
    <section className="portal-panel">
      {section ? (
        <h2>{sections[slug]?.[section]}</h2>
      ) : (
        slug === "announcements" && <h2>Latest announcements</h2>
      )}
      <p className="whitespace-pre-line">
        {String(row?.published || "No announcements have been published.")}
      </p>
    </section>
  );
}
