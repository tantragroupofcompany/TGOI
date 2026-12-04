import PageMessage from "@/components/PageMessage";
import PageHeader from "@/components/PageHeader";
import About from "@/components/About";
import VisionMission from "@/components/VisionMission";
import LeadershipPreview from "@/components/LeadershipPreview";
import Companies from "@/components/Companies";
import { getSiteContent } from "@/lib/content/site";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "About the group",
  description: "Corporate identity, business divisions and leadership of TGOI.",
  alternates: { canonical: "/about" },
};
export default async function Page() {
  const content = await getSiteContent();
  return (
    <>
      <PageHeader
        eyebrow="Group profile"
        title="About the group"
        description="Corporate identity, business divisions and leadership of TGOI."
      />
      <PageMessage slug="about" section="profile">
        <About />
      </PageMessage>
      <Companies companies={content.companies} heading="Group structure" />
      <LeadershipPreview leaders={content.leaderPreviews} />
      <PageMessage slug="about" section="purpose">
        <VisionMission />
      </PageMessage>
      <PageMessage slug="about" section="milestones">
        <section className="portal-panel">
          <h2>Achievements and expansion</h2>
          <p>
            Official milestones and new business activities will be announced as
            they are confirmed.
          </p>
        </section>
      </PageMessage>
      <PageMessage slug="about" />
    </>
  );
}
