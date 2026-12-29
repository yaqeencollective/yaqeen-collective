import type { Metadata } from "next";
import { CommunityApp } from "@/components/admin/community";

export const metadata: Metadata = { title: "Community and growth", robots: { index: false, follow: false } };

export default function Page() {
  const configured = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  return (
    <>
      <h1 className="t-display text-white">Community and growth</h1>
      <div className="mt-10 border-t border-line pt-10"><CommunityApp configured={configured} /></div>
    </>
  );
}
