import type { Metadata } from "next";
import { FinanceApp } from "@/components/admin/finance";

export const metadata: Metadata = { title: "Finance" };

export default function Page() {
  const configured = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  return (
    <>
      <h1 className="t-display text-white">Finance</h1>
      <div className="mt-10 border-t border-line pt-10"><FinanceApp configured={configured} /></div>
    </>
  );
}
