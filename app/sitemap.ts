import { sections } from "@/data/sections";
import type { MetadataRoute } from "next";

/**
 * sitemap.xml — generated dynamically for search engine indexing.
 * Only public pages are listed; corporate/dashboard routes are never exposed.
 */
const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ||
  "https://www.tantragroupofindustries.online";

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();
  return sections.map((s) => ({ url: SITE_URL + s.href, lastModified }));
}
