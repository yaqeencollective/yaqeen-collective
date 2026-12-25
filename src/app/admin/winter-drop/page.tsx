import type { Metadata } from "next";
import { WinterDropApp } from "@/components/admin/winter-drop";

export const metadata: Metadata = { title: "Winter Drop waitlist", robots: { index: false, follow: false } };

export default function Page() {
  const configured = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  return (
    <>
      <h1 className="t-display text-white">Winter Drop</h1>
      <div className="mt-10 border-t border-line pt-10"><WinterDropApp configured={configured} /></div>
    </>
  );
}
