import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { loadCommunityConfig } from "@/lib/community-config";
import { Icon } from "@/components/community-ui";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  openGraph: { images: [{ url: "/og/whatsapp.png", width: 1200, height: 630, alt: "Yaqeen on WhatsApp" }] }, twitter: { card: "summary_large_image", images: ["/og/whatsapp.png"] },
  title: "Follow Yaqeen on WhatsApp",
  description: "The official Yaqeen Collective WhatsApp Channel: collection previews, restocks, polls, giveaways and beneficial reminders.",
  alternates: { canonical: "/whatsapp" },
};
const INDEX: [ReactNode, string, string][] = [
  [<Icon.Eye key="a" />, "Collection previews", "The first look at what we are making."],
  [<Icon.Moon key="b" />, "Reminders", "Short, sourced and beneficial. The reference is always shown."],
  [<Icon.Gift key="c" />, "Giveaways", "One premium piece a month."],
  [<Icon.Bell key="d" />, "Early access and restocks", "You hear when it is ready."],
  [<Icon.Vote key="e" />, "Polls", "Your vote shapes what comes next."],
];

async function Body() {
  const cfg = await loadCommunityConfig();
  return (
    <main className="font-apple bg-black text-white">
      <section className="wrap grid grid-cols-[minmax(0,1fr)] gap-14 pb-20 pt-16 lg:grid-cols-[1.25fr_1fr] lg:gap-24 lg:pb-32 lg:pt-28">
        <h1 className="text-[clamp(3.6rem,14.5vw,9.5rem)] font-medium leading-[0.9] tracking-[-0.06em]">The<br />Yaqeen<br />Channel.</h1>
        <div className="flex flex-col justify-end lg:pb-3">
          <p className="max-w-[22rem] text-[1.12rem] leading-[1.55] text-[#a1a1a1]">Our official WhatsApp Channel. Announcements, reminders and previews, and nobody sees your number.</p>
          <div className="mt-12">
            {cfg.whatsappChannelUrl ? <a href="/go/whatsapp/channel?source=whatsapp-page" className="press inline-flex min-h-[3.5rem] items-center rounded-full bg-white px-9 text-[1.02rem] font-medium text-black">Follow on WhatsApp</a> : <p className="text-[1.05rem] text-[#a1a1a1]">The Channel opens very soon.</p>}
            <p className="mt-6"><Link href="/community?source=whatsapp" className="border-b border-white/40 pb-1 text-[0.98rem] text-[#cfcfcf] hover:border-white">Prefer email? Join the community</Link></p>
          </div>
        </div>
      </section>
      <section className="bg-heritage-ivory text-heritage-obsidian">
        <div className="wrap grid grid-cols-[minmax(0,1fr)] gap-14 py-20 lg:grid-cols-[1.25fr_1fr] lg:gap-24 lg:py-32">
          <div>
            <h2 className="text-[clamp(2.4rem,6vw,4.25rem)] font-medium leading-[0.98] tracking-[-0.045em]">What you<br />will see.</h2>
            <ul className="mt-12">{INDEX.map(([icon, t, d]) => (
              <li key={t} className="flex gap-5 border-t border-heritage-obsidian/15 py-6 first:border-t-0 first:pt-0 lg:gap-7">
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full border border-heritage-obsidian/25">{icon}</span>
                <div><h3 className="text-[1.3rem] font-medium tracking-[-0.025em]">{t}</h3><p className="mt-1 max-w-sm text-[1.02rem] leading-relaxed text-heritage-stone">{d}</p></div>
              </li>))}</ul>
          </div>
          <figure className="self-end"><Image src="/media/community/card-reminder-1.png" alt="A typical reminder from the Channel: Qur'an 94:5-6, with the Arabic, translation and reference." width={540} height={675} className="w-full max-w-sm shadow-[0_40px_80px_-30px_rgba(60,40,10,0.5)]" /><figcaption className="mt-4 text-[0.8rem] text-heritage-stone">A typical Friday reminder.</figcaption></figure>
        </div>
      </section>
      <footer className="wrap flex justify-center py-24"><Image src="/brand/mark-email-gold.png" alt="Yaqeen Collective" width={96} height={125} className="h-[4.5rem] w-auto opacity-90" /></footer>
    </main>
  );
}
export default function Page() { return <div className="top-pad"><Suspense fallback={null}><Body /></Suspense></div>; }
