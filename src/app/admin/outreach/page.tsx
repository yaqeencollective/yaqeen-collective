import type { Metadata } from "next";
import { OutreachApp } from "@/components/admin/outreach";

export const metadata: Metadata = { title: "Sales and sourcing", robots: { index: false, follow: false } };

export default function Page() {
  const configured = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  return (
    <>
      <h1 className="t-display text-white">Sales and sourcing</h1>
      <div className="mt-10 border-t border-line pt-10"><OutreachApp configured={configured} /></div>
    </>
  );
}
