import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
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
      // Legacy Shopify CDN — remove once media has been migrated to Supabase Storage.
      { protocol: "https", hostname: "cdn.shopify.com", pathname: "/s/files/**" },
      { protocol: "https", hostname: "yaqeencollective.com", pathname: "/cdn/shop/**" },
    ],
  },
  /** Keep every old Shopify URL working (SEO + existing links/ads). */
  async redirects() {
    return [
      { source: "/products/untitled-may21_11-49-46", destination: "/products/portable-pocket-prayer-mat", permanent: true },
      { source: "/products/shemagh-ar-rawdah-pristine-white-with-red-cream-embroidery", destination: "/products/ar-rawdah", permanent: true },
      { source: "/products/masri-banded-kufi", destination: "/products/masri-banded-kufi-white", permanent: true },
      { source: "/collections/shemaghs-1", destination: "/collections/signature-shemaghs", permanent: true },
      { source: "/collections/all-shemaghs", destination: "/collections/signature-shemaghs", permanent: true },
      { source: "/collections/all", destination: "/shop", permanent: true },
      { source: "/pages/abous-us", destination: "/pages/about", permanent: true },
      { source: "/policies/refund-policy", destination: "/pages/returns", permanent: true },
      { source: "/policies/shipping-policy", destination: "/pages/shipping", permanent: true },
      { source: "/collections/:c/products/:p", destination: "/products/:p", permanent: true },
    ];
  },
};

export default nextConfig;
