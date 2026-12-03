import { PublicPage, Published } from "@/components/PublicPage";
import { getSiteContent } from "@/lib/content/site";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Introduction",
  description: "Our purpose, vision, mission and business philosophy.",
  alternates: { canonical: "/introduction" },
};
export default function Introduction() {
  const c = getSiteContent();
  return (
    <PublicPage label="03 / Introduction" title="Our purpose">
      <Published section="Introduction" />
      {c.leaderProfiles.map((p) => (
        <article key={p.id}>
          <h2>{p.role}</h2>
          <p>
            <strong>{p.name}</strong>
          </p>
          <p>{p.biography}</p>
        </article>
      ))}
    </PublicPage>
  );
}
