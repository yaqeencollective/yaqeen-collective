import type { MetadataRoute } from "next";
import { getCollection, getCollections, getProducts } from "@/lib/commerce";
import { isUpcomingProduct } from "@/lib/availability";
import { occasionVisible } from "@/lib/occasions";
import { SITE_URL, absolute } from "@/lib/seo";
import catalogue from "../../data/catalogue.json";

/** Only indexable, genuinely live URLs. /ramadan (coming soon), gift links, the bag, search and the API are deliberately absent. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const lastModified = new Date(catalogue._meta.capturedAt);
  const [products, collections] = await Promise.all([getProducts(), getCollections()]);
  const visible = (
    await Promise.all(
      collections.map(async (c) => {
        if (!c.occasion) return c;
        const data = await getCollection(c.handle);
        return data && occasionVisible({}, data.products) ? c : null;
      }),
    )
  ).filter((c): c is NonNullable<typeof c> => Boolean(c));
  const pages = ["", "/shop", "/pages/about", "/pages/faq", "/pages/contact", "/pages/shipping", "/pages/returns", "/community", "/partnerships", "/reviews"];
  return [
    ...pages.map((p) => ({ url: `${SITE_URL}${p}`, priority: p === "" ? 1 : 0.5 })),
    ...visible.map((c) => ({ url: `${SITE_URL}/collections/${c.handle}`, lastModified, priority: 0.8 })),
    ...products.filter((p) => !isUpcomingProduct(p)).map((p) => ({ url: `${SITE_URL}/products/${p.handle}`, lastModified, priority: 0.9, images: p.images.slice(0, 3).map((i) => absolute(i.url)) })),
  ];
}
