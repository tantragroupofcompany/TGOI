import type { Metadata } from "next";
import PageHeader from "@/components/PageHeader";
import LeadershipProfile from "@/components/LeadershipProfile";
import CorporateAccessBanner from "@/components/CorporateAccessBanner";
import { getSiteContent } from "@/lib/content/site";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  alternates: { canonical: "/leadership" },
  title: "Our Leadership",
  description:
    "Meet the leadership team guiding the vision, strategy, and future growth of Tantra Group of Industries (TGOI).",
  openGraph: {
    images: ["/images/tgoi-logo.webp"],
    title: "Our Leadership | Tantra Group of Industries",
    description:
      "Meet the leadership team guiding the vision, strategy, and future growth of TGOI.",
    type: "website",
  },
};

export default async function LeadershipPage() {
  const content = await getSiteContent();
  const profiles = content.leaderProfiles;

  return (
    <>
      <PageHeader
        eyebrow="Leadership"
        title="OUR LEADERSHIP"
        description="Meet the leadership team guiding the vision, strategy, and future growth of TANTRA GROUP OF INDUSTRIES."
      />
      {profiles.map((profile, index) => (
        <LeadershipProfile
          key={profile.id}
          profile={profile}
          responsibilities={content.leaderPreviews.find((leader) => leader.id === profile.id)?.introduction}
          reverse={index % 2 === 1}
        />
      ))}
      <CorporateAccessBanner />
    </>
  );
}
