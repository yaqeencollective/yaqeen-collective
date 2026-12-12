import type { NextConfig } from "next";
import catalogue from "./data/catalogue.json";
import redirectData from "./data/redirects.json";
import { buildRedirects } from "./src/lib/redirects";

const nextConfig: NextConfig = {
  // The stress-test build writes to its own folder so it never touches the normal build (see tests/fixtures/README).
  ...(process.env.NEXT_DIST_DIR ? { distDir: process.env.NEXT_DIST_DIR } : {}),
  cacheComponents: true,
  // The carousel studio reads its Inter font files and our product photographs from disk at run time; make sure the deployed function includes them.
  outputFileTracingIncludes: { "/api/admin/acquisition/carousel": ["./src/lib/carousel/fonts/**", "./public/media/products/**"] },
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  images: {
    formats: ["image/avif", "image/webp"],
    qualities: [75, 85, 90],
    remotePatterns: [
      // Supabase Storage — founder-uploaded photos (host comes from the project URL).
      ...(process.env.NEXT_PUBLIC_SUPABASE_URL
        ? [{ protocol: "https" as const, hostname: new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname, pathname: "/storage/v1/object/public/**" }]
        : []),
      // Judge.me review photos (imported verbatim from the owner's export — see scripts/import-judgeme.mjs).
      { protocol: "https", hostname: "judgeme.imgix.net", pathname: "/**" },
      { protocol: "https", hostname: "cdn.judge.me", pathname: "/**" },
    ],
  },
  /** Keep every old Shopify URL working (SEO + existing links/ads). The map is generated from the catalogue; see src/lib/redirects.ts. */
  async redirects() {
    return buildRedirects(catalogue, redirectData.redirects);
  },
  /** Previews and staging are never indexed (robots.txt also disallows everything there). */
  async headers() {
    return process.env.VERCEL_ENV && process.env.VERCEL_ENV !== "production"
      ? [{ source: "/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] }]
      : [];
  },
};

export default nextConfig;
