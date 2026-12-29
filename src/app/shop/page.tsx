import type { Metadata } from "next";
import { getProducts } from "@/lib/commerce";
import { isUpcomingProduct } from "@/lib/availability";
import { toCard } from "@/lib/card";
import { ShopBrowser, type Group } from "@/components/shop-browser";

export const metadata: Metadata = {
  title: "Shop",
  description: "Shemaghs, Saudi thobes and Masri kufis from Yaqeen Collective, a British Muslim lifestyle brand.",
  alternates: { canonical: "/shop" },
  openGraph: { images: [{ url: "/og/shop.png", width: 1200, height: 630, alt: "Shemaghs, thobes and kufis from Yaqeen Collective" }] }, twitter: { card: "summary_large_image", images: ["/og/shop.png"] },
};

const GROUPS: { id: string; label: string; types: string[] }[] = [
  { id: "shemaghs", label: "Shemaghs", types: ["Shemagh"] },
  { id: "thobes", label: "Thobes", types: ["Thobe"] },
  { id: "kufis", label: "Kufis", types: ["Kufi"] },
  { id: "prayer", label: "Prayer essentials", types: ["Prayer Mat"] },
];

export default async function ShopPage() {
  // Upcoming products live on /winter, /gifts and their own pages until the owner launches them.
  const products = (await getProducts()).filter((p) => !isUpcomingProduct(p));
  const known = new Set(GROUPS.flatMap((g) => g.types));
  const groups: Group[] = GROUPS.map((g) => ({ id: g.id, label: g.label, cards: products.filter((p) => g.types.includes(p.type)).map(toCard) })).filter((g) => g.cards.length);
  // Any product type added later via the dashboard still appears under "All".
  const other = products.filter((p) => !known.has(p.type));
  if (other.length) groups.push({ id: "other", label: "More", cards: other.map(toCard) });

  return (
    <div className="wrap top-pad pb-8">
      <h1 className="t-display mb-8 md:mb-12">Shop</h1>
      <ShopBrowser groups={groups} />
    </div>
  );
}
