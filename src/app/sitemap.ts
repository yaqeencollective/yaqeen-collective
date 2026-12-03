import type { MetadataRoute } from "next";
import { getCollections, getProducts } from "@/lib/commerce";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://yaqeencollective.com";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [products, collections] = await Promise.all([getProducts(), getCollections()]);
  const pages = ["", "/shop", "/pages/about", "/pages/faq", "/pages/contact", "/pages/shipping", "/pages/returns", "/community", "/partnerships", "/ramadan"];
  return [
    ...pages.map((p) => ({ url: `${SITE_URL}${p}` })),
    ...collections.map((c) => ({ url: `${SITE_URL}/collections/${c.handle}` })),
    ...products.map((p) => ({ url: `${SITE_URL}/products/${p.handle}` })),
  ];
}
