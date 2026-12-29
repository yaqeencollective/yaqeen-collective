import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { loadCommunityConfig } from "@/lib/community-config";
import { CommunityJoin } from "@/components/community-join";

export const metadata: Metadata = {
  openGraph: { images: [{ url: "/og/community.png", width: 1200, height: 630, alt: "Yaqeen community" }] }, twitter: { card: "summary_large_image", images: ["/og/community.png"] },
  title: "Join the Yaqeen community",
  description: "Early access to new collections, member offers, giveaways and a first look at what is coming next from Yaqeen Collective.",
  alternates: { canonical: "/community" },
};
const INDEX: [string, string][] = [
  ["Early access", "New collections reach members before the public, wherever we can offer it."],
  ["Restocks", "A message when a favourite returns, so it does not sell out unseen."],
  ["Giveaways", "One premium piece a month, given to the community. Free to enter."],
  ["What we make next", "Vote on colours and the products we make."],
  ["Ramadan and Eid", "Preparation and gifting ahead of the season, not during the rush."],
];

async function Body() {
  const cfg = await loadCommunityConfig();
  return (
    <main className="bg-black text-white">
      <section className="wrap grid grid-cols-[minmax(0,1fr)] gap-14 pb-20 pt-16 lg:grid-cols-[1.25fr_1fr] lg:gap-24 lg:pb-32 lg:pt-28">
        <h1 className="text-[clamp(3.6rem,14.5vw,9.5rem)] font-medium leading-[0.9] tracking-[-0.06em]">Closer to<br />what<br />matters.</h1>
        <div className="flex flex-col justify-end lg:pb-3">
          <p className="max-w-[22rem] text-[1.12rem] leading-[1.55] text-[#a1a1a1]">The Yaqeen community hears first: new collections, restocks, giveaways and what we make next. Free to join, and you choose what you hear.</p>
          <div className="mt-12 max-w-[26rem]"><CommunityJoin whatsappChannel={Boolean(cfg.whatsappChannelUrl)} /></div>
        </div>
      </section>
      <section className="bg-heritage-ivory text-heritage-obsidian">
        <div className="wrap py-20 lg:py-32">
          <p className="text-[0.78rem] uppercase tracking-[0.3em] text-heritage-stone">What members receive</p>
          <ul className="mt-8 border-t border-heritage-obsidian/20">
            {INDEX.map(([t, d]) => (
              <li key={t} className="grid gap-1.5 border-b border-heritage-obsidian/20 py-6 lg:grid-cols-[1fr_1fr] lg:items-baseline lg:py-8">
                <h2 className="text-[clamp(1.5rem,4.5vw,2.4rem)] font-medium tracking-[-0.035em]">{t}</h2>
                <p className="max-w-md text-[1rem] leading-relaxed text-heritage-stone">{d}</p>
              </li>))}
          </ul>
          {cfg.whatsappChannelUrl && <a href="/go/whatsapp/channel?source=community" className="press mt-10 inline-block border-b border-heritage-obsidian/40 pb-1 text-[1.02rem] hover:border-heritage-obsidian">Prefer WhatsApp? Follow the Channel</a>}
        </div>
      </section>
      <footer className="wrap flex flex-col items-center pb-24 pt-24 text-center">
        <Image src="/brand/mark-email-gold.png" alt="Yaqeen Collective" width={96} height={125} className="h-[4.5rem] w-auto opacity-90" />
        <p className="mt-6 max-w-xs text-[0.82rem] leading-relaxed text-[#6a6a6a]">Joining is free and never needs a purchase. See our <Link href="/pages/privacy" className="underline underline-offset-4">privacy notice</Link>.</p>
      </footer>
    </main>
  );
}
export default function CommunityPage() { return <div className="top-pad"><Suspense fallback={null}><Body /></Suspense></div>; }
