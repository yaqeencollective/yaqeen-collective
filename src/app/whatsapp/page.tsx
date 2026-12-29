import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { loadCommunityConfig } from "@/lib/community-config";
import { Mark } from "@/components/logo";

export const metadata: Metadata = { openGraph: { images: [{ url: "/og/whatsapp.png", width: 1200, height: 630, alt: "Yaqeen Collective" }] }, twitter: { card: "summary_large_image", images: ["/og/whatsapp.png"] },
  title: "Follow Yaqeen on WhatsApp",
  description: "The official Yaqeen Collective WhatsApp Channel: new collections, restocks, polls, reminders and behind the scenes.",
  alternates: { canonical: "/whatsapp" },
};
const WHAT = [["New collections", "First to know, with early access where we can offer it."], ["Restocks", "A message the moment a favourite is back."], ["Polls", "Help choose colours and the next products."], ["Reminders", "Short, beneficial reminders and Ramadan preparation."], ["Behind the scenes", "Samples, packaging and how Yaqeen is made."]];

async function Body({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams; const cfg = await loadCommunityConfig();
  const src = typeof sp.source === "string" ? sp.source.slice(0, 30).replace(/[^\w-]/g, "") : "whatsapp-page"; const camp = typeof sp.campaign === "string" ? sp.campaign.slice(0, 60).replace(/[^\w-]/g, "") : "";
  const href = `/go/whatsapp/channel?source=${src || "whatsapp-page"}${camp ? `&campaign=${camp}` : ""}`;
  return (
    <section className="border-t border-line"><div className="wrap max-w-2xl py-[var(--space-section)]">
      <p className="t-label mb-4">Yaqeen Collective</p>
      <h1 className="t-display text-white">The Yaqeen Channel.</h1>
      <p className="t-lead mt-5">Your direct connection to Yaqeen. Early access to collections, exclusive offers, giveaways and a first look at what&apos;s coming next.</p>
      <ul className="mt-8 grid gap-3 text-ui text-silver">{WHAT.map(([t, d]) => <li key={t} className="border-t border-line pt-3"><span className="text-white">{t}.</span> {d}</li>)}</ul>
      <div className="mt-10 flex flex-wrap gap-3">
        {cfg.whatsappChannelUrl ? <a href={href} className="press inline-flex min-h-12 items-center rounded-full bg-white px-8 text-ui font-medium text-black">Follow on WhatsApp</a> : <p className="text-ui text-silver">The Channel opens very soon. Join the email community and we will tell you first.</p>}
        <Link href={`/community?source=whatsapp${camp ? `&campaign=${camp}` : ""}`} className="press inline-flex min-h-12 items-center rounded-full border border-line-strong px-8 text-ui text-white">Join the email community</Link>
      </div>
      <p className="t-small mt-8 !text-ash">Following a WhatsApp Channel shows your phone number to nobody else, and we never message you directly unless you contact us.</p>
    </div></section>
  );
}
export default function Page(props: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <div className="top-pad"><div className="wrap flex justify-center pt-10"><Mark metal className="h-[clamp(5rem,12vw,7rem)]" /></div><Suspense fallback={null}><Body searchParams={props.searchParams} /></Suspense></div>;
}
