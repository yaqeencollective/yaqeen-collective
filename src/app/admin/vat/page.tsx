import type { Metadata } from "next";
import { VatApp } from "@/components/admin/vat";

export const metadata: Metadata = { title: "VAT" };

export default function Page() {
  const configured = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  return (
    <>
      <h1 className="t-display text-white">VAT</h1>
      <div className="mt-10 border-t border-line pt-10"><VatApp configured={configured} /></div>
    </>
  );
}
