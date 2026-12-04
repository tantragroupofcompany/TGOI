import type { Metadata } from "next";
import { Published } from "@/components/PublicPage";
import Hero from "@/components/Hero";
import About from "@/components/About";
import VisionMission from "@/components/VisionMission";
import Directory from "@/components/Directory";
import Link from "next/link";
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
    title: "TANTRA GROUP OF INDUSTRIES (TGOI)",
    description:
      "Building Businesses. Creating Opportunities. Shaping The Future.",
    images: ["/logo/official.webp"],
    type: "website",
  },
};

export default async function HomePage() {
  const content = await getSiteContent();

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Organization",
            name: content.branding.companyName,
            alternateName: "TGOI",
            url: "https://www.tantragroupofindustries.online",
            logo: "https://www.tantragroupofindustries.online/logo/official.webp",
            email: content.contact.email,
            telephone: content.contact.phone,
            address: content.contact.address,
            member: content.leaderProfiles.map((p) => ({
              "@type": "Person",
              name: p.name,
              jobTitle: p.role,
            })),
          }).replace(/</g, "\\u003c"),
        }}
      />
      <Hero />
      <section className="wrap">
        <Published section="Home" />
      </section>
      <Directory companies={content.companies} />
      <About />
      <VisionMission />
      <section className="paper">
        <div className="wrap">
          <div className="kicker">Employment</div>
          <h2>Careers with the group</h2>
          <Link href="/employment">View current openings →</Link>
        </div>
      </section>
      <LeadershipPreview leaders={content.leaderPreviews} />
      {content.leaderProfiles.some((p) => p.message) && (
        <section className="paper">
          <div className="wrap">
            <h2>Messages from our leadership</h2>
            {content.leaderProfiles
              .filter((p) => p.message)
              .map((p) => (
                <article key={p.id}>
                  <h3>{p.messageHeading || p.role}</h3>
                  <blockquote>{p.message}</blockquote>
                  <p>
                    {p.name} · {p.role}
                  </p>
                </article>
              ))}
          </div>
        </section>
      )}
      <section className="paper">
        <div className="wrap">
          <h2>Group announcements</h2>
          <Published section="Announcements" />
        </div>
      </section>
      <ContactPreview contact={content.contact} />
    </>
  );
}
