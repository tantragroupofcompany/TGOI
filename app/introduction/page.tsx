import PageMessage from "@/components/PageMessage";
import PageHeader from "@/components/PageHeader";
import About from "@/components/About";
import VisionMission from "@/components/VisionMission";
import LeadershipPreview from "@/components/LeadershipPreview";
import { getSiteContent } from "@/lib/content/site";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Introducing TGOI",
  description:
    "Explore the purpose, philosophy and direction of Tantra Group of Industries.",
  alternates: { canonical: "/introduction" },
};
export default async function Page() {
  const content = await getSiteContent();
  return (
    <>
      <PageHeader
        eyebrow="Group profile"
        title="Introducing TGOI"
        description="Explore the purpose, philosophy and direction of Tantra Group of Industries."
      />
      <PageMessage slug="introduction" section="profile">
        <About />
      </PageMessage>
      <PageMessage slug="introduction" section="journey">
        <section className="portal-panel">
          <h2>Our beginning and journey</h2>
          <p>
            TGOI brings its business activities together under one parent
            company in Gujarat, India.
          </p>
          <h3>Business philosophy</h3>
          <p>
            Build businesses around useful products and services, support the
            people who run them, and grow responsibly.
          </p>
          <h3>Technology and growth</h3>
          <p>
            The group’s direction spans commerce, applications and project
            development. New ventures are announced when their scope is
            confirmed.
          </p>
        </section>
      </PageMessage>
      <PageMessage slug="introduction" section="purpose">
        <VisionMission />
      </PageMessage>
      <LeadershipPreview leaders={content.leaderPreviews} />
      <PageMessage slug="introduction" />
    </>
  );
}
