import type { NextConfig } from "next";
import catalogue from "./data/catalogue.json";
import redirectData from "./data/redirects.json";
import { buildRedirects } from "./src/lib/redirects";
import site from "./data/site.json";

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
    // Short links for the first giveaway (the query string, e.g. ?source=ig, is carried through).
    const base = [...buildRedirects(catalogue, redirectData.redirects), { source: "/enter", destination: "/giveaway/community-draw-1", permanent: false }, { source: "/win", destination: "/giveaway/community-draw-1", permanent: false }];
    // Contingency (inactive unless data/site.json launch.mode is "enquiries"): every shopping page points at the plain enquiries page.
    if ((site as { launch?: { mode?: string } }).launch?.mode !== "enquiries") return base;
    const to = [{ source: "/", destination: "/enquiries", permanent: false }, ...["/shop", "/cart", "/checkout", "/search", "/gifts", "/winter"].map((s) => ({ source: s, destination: "/enquiries", permanent: false })), ...["/products/:handle", "/collections/:handle"].map((s) => ({ source: s, destination: "/enquiries", permanent: false }))];
    return [...to, ...base.filter((r) => !to.some((t) => t.source === r.source))];
  },
  /** Previews and staging are never indexed (robots.txt also disallows everything there). */
  async headers() {
    // Baseline hardening on every host (Vercel, Railway or any Node server): no MIME sniffing, no framing, minimal referrer, no camera, microphone or location.
    const security = [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "X-Frame-Options", value: "SAMEORIGIN" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
    ];
    return [
      { source: "/:path*", headers: security },
      ...(process.env.VERCEL_ENV && process.env.VERCEL_ENV !== "production"
        ? [{ source: "/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] }]
        : []),
    ];
  },
};

export default nextConfig;
