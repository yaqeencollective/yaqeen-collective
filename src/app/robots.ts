import type { MetadataRoute } from "next";
import { SITE_URL, isIndexable } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  // Staging/preview deployments must never be indexed.
  if (!isIndexable()) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin/", "/cart", "/checkout/", "/gift/", "/api/", "/search"] },
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
