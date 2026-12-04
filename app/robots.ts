import { SITE_URL } from "@/data/site-meta";
import type { MetadataRoute } from "next";

/**
 * robots.txt — generated dynamically.
 * Public pages are indexable; corporate areas are excluded from indexing.
 */

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/corporate", "/corporate/", "/api/", "/uploads/"],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
