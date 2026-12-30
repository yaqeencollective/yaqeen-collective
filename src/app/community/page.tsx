import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { loadCommunityConfig } from "@/lib/community-config";
import { CommunityJoin } from "@/components/community-join";
import { ScrollList } from "@/components/scroll-list";
import { WovenMark } from "@/components/ui/woven-mark";
import QRCode from "qrcode";

export const metadata: Metadata = {
  openGraph: { images: [{ url: "/og/community.png", width: 1200, height: 630, alt: "Yaqeen community" }] }, twitter: { card: "summary_large_image", images: ["/og/community.png"] },
  title: "Join the Yaqeen community",
  description: "Early access to new collections, member offers, giveaways and a first look at what is coming next from Yaqeen Collective.",
  alternates: { canonical: "/community" },
};
/** Desktop visitors scan this to continue joining on their phone. */
const joinCode = (() => { const { modules } = QRCode.create("https://yaqeencollective.com/community?source=qr", { errorCorrectionLevel: "M" }); return { size: modules.size, cells: Array.from(modules.data, (d) => (d ? "1" : "0")).join("") }; })();

const INDEX = [
  { title: "Early access", text: "New collections reach members before the public, wherever we can offer it." },
  { title: "Restocks", text: "A message when a favourite returns, so it does not sell out unseen." },
  { title: "Giveaways", text: "One premium piece a month, given to the community. Free to enter." },
  { title: "What we make next", text: "Vote on colours and the products we make." },
  { title: "Ramadan and Eid", text: "Preparation and gifting ahead of the season, not during the rush." },
];

async function Body() {
  const cfg = await loadCommunityConfig();
  return (
    <main id="top" className="font-apple bg-black text-white">
      <section className="wrap grid grid-cols-[minmax(0,1fr)] gap-14 pb-20 pt-16 lg:grid-cols-[1.25fr_1fr] lg:gap-24 lg:pb-32 lg:pt-28">
        <h1 className="text-[clamp(3.6rem,14.5vw,9.5rem)] font-medium leading-[0.9] tracking-[-0.06em]">Closer to<br />what<br />matters.</h1>
        <div className="flex flex-col justify-end lg:pb-3">
          <p className="max-w-[22rem] text-[1.12rem] leading-[1.55] text-[#a1a1a1]">The Yaqeen community hears first: new collections, restocks, giveaways and what we make next. Free to join, and you choose what you hear.</p>
          <div className="mt-12 max-w-[26rem]"><CommunityJoin whatsappChannel={Boolean(cfg.whatsappChannelUrl)} /></div>
        </div>
      </section>
      <ScrollList label="What members receive" items={INDEX} />
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      {cfg.whatsappChannelUrl && <div className="wrap pb-24"><a href="/go/whatsapp/channel?source=community" className="press inline-flex items-center border-b border-white/40 pb-1 text-[1.02rem] hover:border-white">Prefer WhatsApp? Follow the Channel</a></div>}
      <WovenMark
        code={joinCode}
        action={
          <>
            <p className="t-sub hidden md:mt-8 md:block">Scan to join from your phone</p>
            <p className="t-small mt-2 max-w-[34ch]">Free to join and never needs a purchase. See our <Link href="/pages/privacy" className="underline underline-offset-4">privacy notice</Link>.</p>
            <a href="#join" className="press mt-6 inline-flex min-h-12 items-center rounded-full bg-white px-7 text-ui font-medium text-black">Join with your email</a>
          </>
        }
      >
        <p className="t-sub max-w-[24ch]">Closer to what matters.</p>
      </WovenMark>
      <section id="join" className="wrap grid scroll-mt-24 grid-cols-[minmax(0,1fr)] gap-10 pb-28 pt-12 lg:grid-cols-[1.25fr_1fr] lg:gap-24 lg:pb-40">
        <h2 className="text-[clamp(2.6rem,9vw,6rem)] font-medium leading-[0.95] tracking-[-0.05em]">Join the<br />community.</h2>
        <div className="flex flex-col justify-end lg:pb-2">
          <p className="max-w-[22rem] text-[1.05rem] leading-[1.55] text-[#a1a1a1]">Free, never needs a purchase, and you choose what you hear.</p>
          <div className="mt-10 max-w-[26rem]"><CommunityJoin whatsappChannel={Boolean(cfg.whatsappChannelUrl)} /></div>
        </div>
      </section>
    </main>
  );
}
export default function CommunityPage() { return <div className="top-pad"><Suspense fallback={<div className="min-h-[100svh]" aria-hidden />}><Body /></Suspense></div>; }
