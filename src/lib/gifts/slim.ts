import type { Product } from "../commerce/types";
import { lowOf } from "../commerce/public";

/** Only what the gift engine reads. Sent to the browser so the configurator and the server evaluate the same data. */
export function slimProduct(p: Product): Product {
  return {
    id: p.id, handle: p.handle, title: p.title, subtitle: p.subtitle, type: p.type, summary: "", body: "", specs: {}, highlights: [],
    options: p.options,
    variants: p.variants.map((v) => ({ id: v.id, title: v.title, price: v.price, compareAtPrice: null, availableForSale: v.availableForSale, selectedOptions: v.selectedOptions, lowStock: lowOf(p, v), image: v.image ? { url: v.image.url, alt: v.image.alt } : undefined })),
    images: p.images.slice(0, 1).map((i) => ({ url: i.url, alt: i.alt, width: i.width, height: i.height })),
    priceRange: p.priceRange, availableForSale: p.availableForSale,
    lifecycle: p.lifecycle, purchasable: p.purchasable, preorderEnabled: p.preorderEnabled, lowStockThreshold: p.lowStockThreshold,
    provisionalPrice: p.provisionalPrice, preview: p.preview, giftCategory: p.giftCategory, packUnits: p.packUnits,
  };
}
