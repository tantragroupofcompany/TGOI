import { publicMetadata } from "@/data/site-meta";
import { PublicPage, Published } from "@/components/PublicPage";
import { getSiteContent } from "@/lib/content/site";
import Directory from "@/components/Directory";
import LeadershipProfile from "@/components/LeadershipProfile";
export const dynamic = "force-dynamic";
export const metadata = publicMetadata(
  "/about",
  "About",
  "Group identity, business structure and corporate leadership.",
);
export default async function About() {
  const c = await getSiteContent();
  return (
    <>
      <PublicPage label="05 / About" title="About the group">
        <p>{c.heroIntro}</p>
        <h2 id="leadership">Corporate leadership</h2>
        <a href="/leadership">Meet the leadership team</a>
        <p>Founder · Chairman · CEO &amp; Managing Director</p>
        <a href="/corporate/login" className="text-sm underline">
          Corporate Access
        </a>
        <Published section="About" />
      </PublicPage>
      {c.leaderProfiles.map((p) => (
        <LeadershipProfile key={p.id} profile={p} />
      ))}
      <Directory companies={c.companies} />
    </>
  );
}
