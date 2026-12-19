import type { ImageRole, Product, ProductImage } from "./commerce/types";

/**
 * Photography is data. Every layout asks for a role, never a position, so a product with one supplied poster
 * looks deliberate today and upgrades by itself when the dashboard adds worn, back or detail photographs.
 */
const GALLERY_ORDER: ImageRole[] = ["front", "worn", "back", "detail", "flat", "film"];
const CARD_PRIMARY: ImageRole[] = ["front", "worn", "flat", "back", "detail"];
const CARD_HOVER: ImageRole[] = ["worn", "back", "detail"];

const rank = (img: ProductImage, order: ImageRole[]) => {
  const i = img.role ? order.indexOf(img.role) : -1;
  return i < 0 ? order.length : i;
};

/** Stable sort by role order (images without a role keep their supplied position after tagged ones). */
export function galleryOrder(images: ProductImage[]): ProductImage[] {
  return images.map((img, i) => ({ img, i })).sort((a, b) => rank(a.img, GALLERY_ORDER) - rank(b.img, GALLERY_ORDER) || a.i - b.i).map((x) => x.img);
}

/** The photograph a card or rail should lead with. */
export function cardImage(images: ProductImage[]): ProductImage | undefined {
  if (!images.length) return undefined;
  return [...images].map((img, i) => ({ img, i })).sort((a, b) => rank(a.img, CARD_PRIMARY) - rank(b.img, CARD_PRIMARY) || a.i - b.i)[0].img;
}

/**
 * A second view for the desktop hover cross-fade. Only a genuinely different role qualifies (worn, back, detail)
 * and never a framed poster, so it is a pure enhancement: nothing essential is ever hidden behind hover.
 */
export function hoverImage(images: ProductImage[], lead: ProductImage | undefined): ProductImage | undefined {
  return images.find((img) => img !== lead && img.url !== lead?.url && !img.framed && img.role && CARD_HOVER.includes(img.role));
}

/** CSS for placing a photograph in a fixed frame without damaging it. */
export function frameStyle(img: ProductImage | undefined): { fit: "cover" | "contain"; objectPosition: string; ground?: string } {
  if (!img) return { fit: "cover", objectPosition: "50% 50%" };
  const fit = img.framed ? "cover" : (img.fit ?? "cover");
  const f = img.focal ?? { x: 50, y: 50 };
  return { fit, objectPosition: `${f.x}% ${f.y}%`, ground: fit === "contain" ? img.ground : undefined };
}

export const productCardImage = (p: Pick<Product, "images">) => cardImage(p.images);
