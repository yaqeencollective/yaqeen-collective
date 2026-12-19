import type { Metadata } from "next";
import { InventoryApp } from "@/components/admin/inventory";

export const metadata: Metadata = { title: "Stock" };

export default function Page() {
  const configured = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  return (
    <>
      <h1 className="t-display text-white">Stock</h1>
      <div className="mt-10 border-t border-line pt-10"><InventoryApp configured={configured} /></div>
    </>
  );
}
