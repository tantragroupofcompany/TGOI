import type { Metadata } from "next";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { getSiteContent } from "@/lib/content/site";
import "./globals.css";

export const dynamic = "force-dynamic";
const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL || "https://tantragroupofindustries.online";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default:
      "TANTRA GROUP OF INDUSTRIES (TGOI) | Building Businesses. Creating Opportunities.",
    template: "%s | TANTRA GROUP OF INDUSTRIES",
  },
  description:
    "Official website of TANTRA GROUP OF INDUSTRIES — a parent company building businesses, creating opportunities, and shaping the future.",
  icons: { icon: "/icon.png" },
  openGraph: {
    title: "TANTRA GROUP OF INDUSTRIES (TGOI)",
    description:
      "Official website of TANTRA GROUP OF INDUSTRIES — building businesses, creating opportunities, and shaping the future.",
    url: SITE_URL,
    images: ["/images/tgoi-logo.webp"],
    siteName: "Tantra Group of Industries",
    locale: "en_US",
    type: "website",
  },
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const content = await getSiteContent();

  return (
    <html lang="en">
      <body className="bg-night-950 text-white antialiased">
        <Navbar
          companyName={content.branding.companyName}
          logoPath={content.branding.logoPath}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "Organization",
              name: content.branding.companyName,
              founder: content.leaderProfiles
                .filter((p) => p.role === "FOUNDER")
                .map((p) => ({
                  "@type": "Person",
                  name: p.name,
                  jobTitle: p.role,
                })),
              alternateName: "TGOI",
              url: SITE_URL,
              logo: new URL(content.branding.logoPath, SITE_URL).href,
              telephone: content.contact.phone,
              email: content.contact.email,
              address: content.contact.address,
            }).replace(/</g, "\\u003c"),
          }}
        />
        <main>{children}</main>
        <Footer />
      </body>
    </html>
  );
}
