import type { MetadataRoute } from "next";

/**
 * sitemap.xml — generated dynamically for search engine indexing.
 * Only public pages are listed; corporate/dashboard routes are never exposed.
 */
const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL || "https://tantragroupofindustries.online";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    "/",
    "/company",
    "/introduction",
    "/employment",
    "/about",
    "/contact",
  ].map((path) => ({ url: SITE_URL + path }));
}
