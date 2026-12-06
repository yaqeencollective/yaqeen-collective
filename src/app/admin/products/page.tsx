import type { Metadata } from "next";
import { ProductsApp } from "@/components/admin/products";

export const metadata: Metadata = { title: "Products" };

export default function Page() {
  const configured = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  return (
    <>
      <h1 className="t-display text-white">Products</h1>
      <div className="mt-10 border-t border-line pt-10"><ProductsApp configured={configured} /></div>
    </>
  );
}
