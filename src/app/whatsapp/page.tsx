import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { loadCommunityConfig } from "@/lib/community-config";
import { ScrollList } from "@/components/scroll-list";

export const metadata: Metadata = {
  openGraph: { images: [{ url: "/og/whatsapp.png", width: 1200, height: 630, alt: "Yaqeen on WhatsApp" }] }, twitter: { card: "summary_large_image", images: ["/og/whatsapp.png"] },
  title: "Follow Yaqeen on WhatsApp",
  description: "The official Yaqeen Collective WhatsApp Channel: collection previews, restocks, polls, giveaways and beneficial reminders.",
  alternates: { canonical: "/whatsapp" },
};
const INDEX = [
  { title: "Collection previews", text: "The first look at what we are making." },
  { title: "Reminders", text: "Short, sourced and beneficial. The reference is always shown." },
  { title: "Giveaways", text: "One premium piece a month." },
  { title: "Early access and restocks", text: "You hear when it is ready." },
  { title: "Polls", text: "Your vote shapes what comes next." },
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
      <ScrollList label="What you will see" items={INDEX} />
      <section className="wrap pb-24 lg:pb-36">
        <figure className="max-w-sm"><Image src="/media/community/card-reminder-1.png" alt="A typical reminder from the Channel: Qur'an 94:5-6, with the Arabic, translation and reference." width={540} height={675} className="w-full" /><figcaption className="mt-4 text-[0.8rem] text-[#6a6a6a]">A typical Friday reminder.</figcaption></figure>
      </section>
      <footer className="wrap flex justify-center py-24"><Image src="/brand/mark-email-gold.png" alt="Yaqeen Collective" width={96} height={125} className="h-[4.5rem] w-auto opacity-90" /></footer>
    </main>
  );
}
export default function Page() { return <div className="top-pad"><Suspense fallback={null}><Body /></Suspense></div>; }
