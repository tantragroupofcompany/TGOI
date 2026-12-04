import type { Metadata } from "next";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { getSiteContent } from "@/lib/content/site";
import "./globals.css";

export const dynamic = "force-dynamic";
const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ||
  "https://www.tantragroupofindustries.online";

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
    siteName: "Tantra Group of Industries",
    images: ["/logo/official.webp"],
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
        <main>{children}</main>
        <Footer />
      </body>
    </html>
  );
}
