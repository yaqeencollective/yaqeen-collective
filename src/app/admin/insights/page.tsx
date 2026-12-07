import type { Metadata } from "next";
import { InsightsApp } from "@/components/admin/insights";

export const metadata: Metadata = { title: "Insights" };

export default function Page() {
  const configured = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  return (
    <>
      <h1 className="t-display text-white">Insights</h1>
      <div className="mt-10 border-t border-line pt-10"><InsightsApp configured={configured} /></div>
    </>
  );
}
