import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo/site";

/**
 * Only public, indexable routes. Cart, checkout, and order confirmation are
 * intentionally excluded because they are noindex.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: SITE_URL,
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: `${SITE_URL}/filled-donuts`,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${SITE_URL}/mini-donuts`,
      changeFrequency: "weekly",
      priority: 0.8,
    },
  ];
}
