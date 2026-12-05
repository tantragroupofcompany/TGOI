import { publicMetadata } from "@/data/site-meta";
/* eslint-disable @next/next/no-img-element -- managed local assets */
import { PublicPage, Published } from "@/components/PublicPage";
import { getSiteContent } from "@/lib/content/site";
export const dynamic = "force-dynamic";
export const metadata = publicMetadata(
  "/company",
  "Company",
  "Group profile, business divisions and published company announcements.",
);
export default async function Company() {
  const c = await getSiteContent();
  return (
    <PublicPage label="02 / Company" title="The group portfolio">
      <h2>Tantra Group of Industries</h2>
      <p>{c.heroIntro}</p>
      <Published section="Company" />
      <h2>Business divisions</h2>
      {c.companies.map((d) => (
        <article id={"division-" + d.id} key={d.id}>
          <div className="kicker">{d.category || "Group business"}</div>
          <h3 className="text-2xl font-semibold">{d.name}</h3>
          {d.logo && !d.logo.includes("placeholder") && (
            <img alt={d.name + " logo"} src={d.logo} width="100" />
          )}
          {d.image && <img src={d.image} alt="" className="max-h-96" />}
          <p>{d.description}</p>
          {d.website && <a href={d.website}>Visit {d.name} ↗</a>}
        </article>
      ))}
      <h2>Company announcements</h2>
      <Published section="Announcements" />
    </PublicPage>
  );
}
