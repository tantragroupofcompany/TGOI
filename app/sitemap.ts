import { SITE_URL } from "@/data/site-meta";
import { sections } from "@/data/sections";
import type { MetadataRoute } from "next";

/**
 * sitemap.xml — generated dynamically for search engine indexing.
 * Only public pages are listed; corporate/dashboard routes are never exposed.
 */

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    ...sections.map((s) => ({ url: SITE_URL + s.href })),
    { url: SITE_URL + "/leadership" },
  ];
}
