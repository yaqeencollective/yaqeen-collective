import { Suspense } from "react";
import type { Metadata } from "next";
import { OrdersApp } from "@/components/admin/orders";

export const metadata: Metadata = { title: "Orders" };

export default function Page() {
  const configured = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  return (
    <>
      <h1 className="t-display text-white">Orders</h1>
      <div className="mt-10 border-t border-line pt-10"><Suspense fallback={<p role="status" className="text-meta text-silver">Loading…</p>}><OrdersApp configured={configured} /></Suspense></div>
    </>
  );
}
