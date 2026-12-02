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
    all: <ProductGrid products={products} lead />,
    ...Object.fromEntries(groups.map((g) => [g.id, <ProductGrid key={g.id} products={g.items} lead />])),
  };

  return (
    <div className="mx-auto max-w-[1400px] px-5 pb-8 pt-28 lg:px-10 lg:pt-36">
      <p className="kicker">Shop</p>
      <h1 className="display mt-4 text-[clamp(3rem,8vw,6.5rem)]">The collection.</h1>
      <p className="mt-5 max-w-md text-base leading-relaxed text-silver sm:text-lg">
        Thoughtfully selected menswear and everyday Islamic essentials.
      </p>
      <div className="mt-12">
        <CategoryTabs tabs={tabs} panels={panels} />
      </div>
    </div>
  );
}
