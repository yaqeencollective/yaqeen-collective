import type { Metadata } from "next";
import { GrowthApp } from "@/components/admin/growth";

export const metadata: Metadata = { title: "Growth" };

export default function Page() {
  const configured = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  return (
    <>
      <h1 className="t-display text-white">Growth</h1>
      <div className="mt-10 border-t border-line pt-10"><GrowthApp configured={configured} /></div>
    </>
  );
}
