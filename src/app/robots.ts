import type { MetadataRoute } from "next";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://yaqeencollective.com";

export default function robots(): MetadataRoute.Robots {
  // Staging/preview deployments must never be indexed.
  if (process.env.VERCEL_ENV && process.env.VERCEL_ENV !== "production") {
    return { rules: { userAgent: "*", disallow: "/" } };
  }
  return { rules: { userAgent: "*", allow: "/", disallow: ["/cart", "/gift/", "/api/"] }, sitemap: `${SITE_URL}/sitemap.xml` };
}
