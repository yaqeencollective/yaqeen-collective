import type { Metadata } from "next";
import { OverviewApp } from "@/components/admin/overview";

export const metadata: Metadata = { title: "Today" };

export default function Page() {
  const configured = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  return (
    <>
      <h1 className="t-display text-white">Today</h1>
      <div className="mt-10 border-t border-line pt-10"><OverviewApp configured={configured} /></div>
    </>
  );
}
