// Giveaway page. (No review or rating content here.)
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
      <div className="mt-10">{(g as { entry_mode?: string }).entry_mode === "admin" ? <><ol className="grid gap-3" aria-label="How to enter">
          {[["Follow the WhatsApp Channel", "/go/whatsapp/channel?source=giveaway&campaign=first-giveaway", "Follow"], ["Join the Yaqeen email community (optional, never needed to enter)", "/community?source=giveaway", "Join"], ["Send us a message on Instagram with the word community and your email", "https://ig.me/m/yaqeencollective", "Message us"]].map(([t, href, cta], i) => (
            <li key={t} className="flex items-center justify-between gap-4 border-t border-line py-4"><span className="flex gap-4 text-ui text-white"><span className="text-meta text-gold">{String(i + 1).padStart(2, "0")}</span><span>{t}</span></span><a href={href} className="press inline-flex h-10 shrink-0 items-center rounded-full bg-white px-5 text-meta font-medium text-black">{cta}</a></li>))}
        </ol>
        <p className="mt-6 text-meta text-silver">Early access and offers go to the email community first. Joining is your choice and never affects your entry.</p></> : open ? <GiveawayForm gkey={g.key} keyword={g.keyword} /> : <p className="text-ui text-white">{g.status === "drawn" || g.status === "closed" ? "This giveaway has closed." : "This giveaway is not open for entries right now."}</p>}</div>
      <h2 className="t-sub mt-16">Terms and conditions</h2>
      <div className="mt-4 whitespace-pre-line text-meta text-silver">{g.terms}</div>
    </div>
  );
}
export default function Page(props: { params: Promise<{ key: string }> }) { return <Suspense fallback={<div className="min-h-[100svh]" aria-hidden />}><Body params={props.params} /></Suspense>; }
