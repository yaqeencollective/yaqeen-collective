import type { Metadata } from "next";
import { AudienceApp } from "@/components/admin/audience";

export const metadata: Metadata = { title: "Audience", robots: { index: false, follow: false } };

export default function Page() {
  const configured = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  return (<><h1 className="t-display text-white">Audience</h1><div className="mt-10 border-t border-line pt-10"><AudienceApp configured={configured} /></div></>);
}
