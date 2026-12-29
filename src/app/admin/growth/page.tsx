import type { Metadata } from "next";
import { GrowthHubApp } from "@/components/admin/growth-hub";

export const metadata: Metadata = { title: "Growth" };

export default function Page() {
  const configured = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  return (
    <>
      <h1 className="t-display text-white">Growth</h1>
      <p className="mt-4 max-w-2xl text-meta text-silver">One place for approvals, promotions, referrals, emails, partners and the content calendar. Nothing here sends, posts, discounts or pays without your approval.</p>
      <div className="mt-10 border-t border-line pt-10"><GrowthHubApp configured={configured} /></div>
    </>
  );
}
