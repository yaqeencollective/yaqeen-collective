import type { Metadata } from "next";
import { getProducts } from "@/lib/commerce";
import { ProductGrid } from "@/components/product-card";

export const metadata: Metadata = {
  title: "Shop all",
  description: "Shemaghs, Saudi thobes, Masri kufis and prayer essentials from Yaqeen Collective.",
};

export default async function ShopPage() {
  const products = await getProducts();
  return (
    <div className="mx-auto max-w-6xl px-5 pt-14">
      <h1 className="mb-10 text-4xl font-bold tracking-tight">Shop all</h1>
      <ProductGrid products={products} />
    </div>
  );
}
