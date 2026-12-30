import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { GiveawayForm } from "@/components/giveaway-form";
import { giveawayIsOpen } from "@/lib/community";

export const metadata: Metadata = { openGraph: { images: [{ url: "/og/giveaway.png", width: 1200, height: 630, alt: "Yaqeen Collective" }] }, twitter: { card: "summary_large_image", images: ["/og/giveaway.png"] }, title: "Giveaway", robots: { index: false, follow: false } };

async function Body({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  if (process.env.COMMERCE_PROVIDER !== "supabase" || !process.env.SUPABASE_SERVICE_ROLE_KEY) notFound();
  const { createServerClient } = await import("@/lib/supabase/server");
  const { data: g } = await createServerClient().from("giveaways").select("key,name,prize,prize_confirmed,eligibility,instructions,terms,opens_at,closes_at,status,approved_at,keyword,entry_mode").eq("key", key).maybeSingle();
  if (!g || !g.approved_at) notFound();   // an unapproved giveaway does not exist publicly
  const open = giveawayIsOpen(g); const fmt = (d: string | null) => (d ? new Date(d).toLocaleString("en-GB", { dateStyle: "long", timeStyle: "short", timeZone: "Europe/London" }) : "");
  return (
    <div className="wrap max-w-2xl py-24">
      <p className="t-label mb-4">Giveaway</p>
      <h1 className="t-display text-white">{g.name}</h1>
      <p className="t-lead mt-5">Prize: {g.prize}</p>
      <p className="mt-3 text-meta text-silver">{(g as { entry_mode?: string }).entry_mode === "admin" ? "Closing date: see the terms below. Free entry, no purchase necessary." : `Opens ${fmt(g.opens_at)}. Closes ${fmt(g.closes_at)}. Free entry, no purchase necessary.`}</p>
      {g.instructions && <p className="mt-5 text-ui text-silver">{g.instructions}</p>}
      <p className="mt-5 text-meta text-silver">Eligibility: {g.eligibility}</p>
      <div className="mt-10">{(g as { entry_mode?: string }).entry_mode === "admin" ? <p className="text-ui text-white">Entries are taken by direct message on Instagram. See the instructions above.</p> : open ? <GiveawayForm gkey={g.key} keyword={g.keyword} /> : <p className="text-ui text-white">{g.status === "drawn" || g.status === "closed" ? "This giveaway has closed." : "This giveaway is not open for entries right now."}</p>}</div>
      <h2 className="t-sub mt-16">Terms and conditions</h2>
      <div className="mt-4 whitespace-pre-line text-meta text-silver">{g.terms}</div>
    </div>
  );
}
export default function Page(props: { params: Promise<{ key: string }> }) { return <Suspense fallback={<div className="min-h-[100svh]" aria-hidden />}><Body params={props.params} /></Suspense>; }
