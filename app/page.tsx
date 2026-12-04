import PageImage from "@/components/PageImage";
import PageMessage from "@/components/PageMessage";
import Link from "next/link";
import type { Metadata } from "next";
import Hero from "@/components/Hero";
import About from "@/components/About";
import VisionMission from "@/components/VisionMission";
import Companies from "@/components/Companies";
import LeadershipPreview from "@/components/LeadershipPreview";
import ContactPreview from "@/components/ContactPreview";
import { getSiteContent } from "@/lib/content/site";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
  title: "TANTRA GROUP OF INDUSTRIES (TGOI) | Official Corporate Website",
  description:
    "Official parent company portal of Tantra Group of Industries (TGOI) — building, nurturing, and scaling businesses across commerce, technology, and services.",
  openGraph: {
    images: ["/images/tgoi-logo.webp"],
    title: "TANTRA GROUP OF INDUSTRIES (TGOI)",
    description:
      "Building Businesses. Creating Opportunities. Shaping The Future.",
    type: "website",
  },
};

export default async function HomePage() {
  const content = await getSiteContent();

  return (
    <>
      <Hero intro={content.heroIntro} />
      <PageImage page="home" />
      <PageMessage slug="home" section="profile">
        <About />
      </PageMessage>
      <PageMessage slug="home" section="purpose">
        <VisionMission />
      </PageMessage>
      <Companies companies={content.companies} />
      <LeadershipPreview leaders={content.leaderPreviews} />
      <PageMessage slug="announcements" />
      <section className="portal-panel">
        <h2>Employment</h2>
        <p>Find opportunities across the group.</p>
        <Link href="/employment">Explore current openings →</Link>
      </section>
      <PageMessage slug="home" section="highlights">
        <section className="portal-panel">
          <h2>Group highlights</h2>
          <p>
            {content.companies.length} published business profiles ·{" "}
            {content.leaderProfiles.length} leadership profiles
          </p>
          {content.leaderProfiles.map((p) => (
            <article key={p.id}>
              <h3>{p.role} message</h3>
              <p>{p.message}</p>
              <small>{p.name}</small>
            </article>
          ))}
        </section>
      </PageMessage>
      <ContactPreview contact={content.contact} />
      <PageMessage slug="home" />
    </>
  );
}
