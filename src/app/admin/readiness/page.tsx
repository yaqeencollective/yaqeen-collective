import type { Metadata } from "next";
import { ReadinessApp } from "@/components/admin/readiness";

export const metadata: Metadata = { title: "Product readiness", robots: { index: false, follow: false } };

export default function Page() {
  const configured = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  return (
    <>
      <h1 className="t-display text-white">Product readiness</h1>
      <div className="mt-10 border-t border-line pt-10"><ReadinessApp configured={configured} /></div>
    </>
  );
}
