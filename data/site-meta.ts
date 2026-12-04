import type { Metadata } from "next";

export const SITE_URL = "https://www.tantragroupofindustries.online";
export const SOCIAL_IMAGE = "/logo/official.webp";

export function publicMetadata(
  path: string,
  title: string,
  description: string,
): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      title,
      description,
      url: path,
      siteName: "Tantra Group of Industries",
      images: [SOCIAL_IMAGE],
      type: "website",
    },
  };
}
