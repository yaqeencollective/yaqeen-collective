import type { Metadata } from "next";
import { getProducts } from "@/lib/commerce";
import { ProductGrid } from "@/components/product-card";
import { CategoryTabs, type Tab } from "@/components/category-tabs";

export const metadata: Metadata = {
  title: "Shop",
  description: "Shemaghs, Saudi thobes, Masri kufis and prayer essentials from Yaqeen Collective.",
};

const GROUPS: { id: string; label: string; types: string[] }[] = [
  { id: "shemaghs", label: "Shemaghs", types: ["Shemagh"] },
  { id: "thobes", label: "Thobes", types: ["Thobe"] },
  { id: "kufis", label: "Kufis", types: ["Kufi"] },
  { id: "prayer", label: "Prayer essentials", types: ["Prayer Mat"] },
];

export default async function ShopPage() {
  const products = await getProducts();
  const known = new Set(GROUPS.flatMap((g) => g.types));
  const groups = GROUPS.map((g) => ({ ...g, items: products.filter((p) => g.types.includes(p.type)) })).filter((g) => g.items.length);
  // Any product type added later via the dashboard still appears under "All".
  const other = products.filter((p) => !known.has(p.type));
  if (other.length) groups.push({ id: "other", label: "More", types: [], items: other });

  const tabs: Tab[] = [{ id: "all", label: "All", count: products.length }, ...groups.map((g) => ({ id: g.id, label: g.label, count: g.items.length }))];
  const panels = {
    all: <ProductGrid products={products} />,
    ...Object.fromEntries(groups.map((g) => [g.id, <ProductGrid key={g.id} products={g.items} />])),
  };

  return (
    <div className="wrap top-pad pb-8">
      <h1 className="t-display mb-8 md:mb-12">Shop</h1>
      <CategoryTabs tabs={tabs} panels={panels} />
    </div>
  );
}
