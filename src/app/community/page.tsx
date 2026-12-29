import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { loadCommunityConfig } from "@/lib/community-config";
import { CommunityJoin } from "@/components/community-join";
import { Icon } from "@/components/community-ui";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  openGraph: { images: [{ url: "/og/community.png", width: 1200, height: 630, alt: "Yaqeen community" }] }, twitter: { card: "summary_large_image", images: ["/og/community.png"] },
  title: "Join the Yaqeen community",
  description: "Early access to new collections, member offers, giveaways and a first look at what is coming next from Yaqeen Collective.",
  alternates: { canonical: "/community" },
};
const INDEX: [ReactNode, string, string][] = [
  [<Icon.Key key="a" />, "Early access", "New collections reach members before the public, wherever we can offer it."],
  [<Icon.Bell key="b" />, "Restocks", "A message when a favourite returns, so it does not sell out unseen."],
  [<Icon.Gift key="c" />, "Giveaways", "One premium piece a month, given to the community. Free to enter."],
  [<Icon.Vote key="d" />, "What we make next", "Vote on colours and the products we make."],
  [<Icon.Moon key="e" />, "Ramadan and Eid", "Preparation and gifting ahead of the season, not during the rush."],
];

async function Body() {
  const cfg = await loadCommunityConfig();
  return (
    <main className="font-apple bg-black text-white">
      <section className="wrap grid grid-cols-[minmax(0,1fr)] gap-14 pb-20 pt-16 lg:grid-cols-[1.25fr_1fr] lg:gap-24 lg:pb-32 lg:pt-28">
        <h1 className="text-[clamp(3.6rem,14.5vw,9.5rem)] font-medium leading-[0.9] tracking-[-0.06em]">Closer to<br />what<br />matters.</h1>
        <div className="flex flex-col justify-end lg:pb-3">
          <p className="max-w-[22rem] text-[1.12rem] leading-[1.55] text-[#a1a1a1]">The Yaqeen community hears first: new collections, restocks, giveaways and what we make next. Free to join, and you choose what you hear.</p>
          <div className="mt-12 max-w-[26rem]"><CommunityJoin whatsappChannel={Boolean(cfg.whatsappChannelUrl)} /></div>
        </div>
      </section>
      <section className="bg-heritage-ivory text-heritage-obsidian">
        <div className="wrap grid grid-cols-[minmax(0,1fr)] gap-12 py-20 lg:grid-cols-[1fr_1.4fr] lg:gap-24 lg:py-32">
          <h2 className="text-[clamp(2.4rem,6vw,4.25rem)] font-medium leading-[0.98] tracking-[-0.045em] lg:sticky lg:top-32 lg:self-start">What members<br />receive.</h2>
          <div>
            <ul>
              {INDEX.map(([icon, t, d]) => (
                <li key={t} className="flex gap-5 border-t border-heritage-obsidian/15 py-7 first:border-t-0 first:pt-0 lg:gap-7">
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full border border-heritage-obsidian/25 text-heritage-obsidian">{icon}</span>
                  <div><h3 className="text-[1.3rem] font-medium tracking-[-0.025em]">{t}</h3><p className="mt-1 max-w-md text-[1.02rem] leading-relaxed text-heritage-stone">{d}</p></div>
                </li>))}
            </ul>
            {cfg.whatsappChannelUrl && <a href="/go/whatsapp/channel?source=community" className="press mt-10 inline-flex items-center gap-2.5 border-b border-heritage-obsidian/40 pb-1 text-[1.02rem] hover:border-heritage-obsidian"><Icon.WhatsApp />Prefer WhatsApp? Follow the Channel</a>}
          </div>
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
