import type { Metadata } from "next";
import Image from "next/image";
import { Suspense } from "react";
import { loadCommunityConfig } from "@/lib/community-config";
import { futureFeaturesPublic } from "@/lib/launch-flags";
import { giveawayIsOpen } from "@/lib/community";
import { Icon, IMG } from "@/components/community-ui";

export const metadata: Metadata = {
  openGraph: { images: [{ url: "/og/links.png", width: 1200, height: 630, alt: "Yaqeen Collective" }] }, twitter: { card: "summary_large_image", images: ["/og/links.png"] },
  title: { absolute: "Yaqeen Collective | Islamic lifestyle, clothing and gifting" }, description: "Shop Yaqeen, join the community and follow the WhatsApp Channel.", alternates: { canonical: "/links" },
};
type Item = { label: string; sub: string; href: string; img?: string; icon?: React.ReactNode };

async function openGiveaway() {
  if (process.env.COMMERCE_PROVIDER !== "supabase" || !process.env.SUPABASE_SERVICE_ROLE_KEY) return null;
  try {
    const { createServerClient } = await import("@/lib/supabase/server");
    const { data } = await createServerClient().from("giveaways").select("key,name,prize,prize_confirmed,terms,opens_at,closes_at,status,approved_at").eq("status", "approved").order("closes_at").limit(5);
    const g = ((data ?? []) as { key: string; name: string; prize: string; prize_confirmed: boolean; terms: string; opens_at: string | null; closes_at: string | null; status: string; approved_at: string | null }[]).find((x) => giveawayIsOpen(x));
    return g ?? null;
  } catch { return null; }
}

async function Links({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams; const cfg = await loadCommunityConfig(); const giveaway = await openGiveaway();
  const keep = new URLSearchParams(); for (const k of ["utm_source", "utm_medium", "utm_campaign", "campaign", "ref"]) { const v = sp[k]; if (typeof v === "string" && v) keep.set(k, v.slice(0, 60)); }
  const src = typeof sp.utm_source === "string" ? sp.utm_source.replace(/[^\w-]/g, "").slice(0, 30) : "links";
  const q = (extra: Record<string, string>) => { const p = new URLSearchParams(keep); for (const [k, v] of Object.entries(extra)) p.set(k, v); return `?${p}`; };
  // The featured card follows the commercial calendar: an open giveaway first, otherwise the Winter Collection.
  const featured: Item = giveaway ? { label: giveaway.name, sub: "Free to enter. Closes soon.", href: `/giveaway/${giveaway.key}${q({ utm_source: src })}`, img: IMG.shemagh } : { label: "The Winter Collection", sub: "Moroccan hooded djellabas. Register to hear first.", href: `/winter-drop${q({ utm_source: src })}`, img: IMG.hoodGrey };
  const items: Item[] = [
    { label: "Shop Yaqeen", sub: "Shemaghs, thobes, kufis and more", href: `/shop${q({ utm_source: src, utm_medium: "social" })}`, img: IMG.shemaghNavy },
    ...(cfg.whatsappChannelUrl ? [{ label: "Follow on WhatsApp", sub: "Reminders, restocks and previews", href: `/go/whatsapp/channel?source=${src}`, icon: <Icon.WhatsApp /> }] : []),
    { label: "Join the community", sub: "Early access and member offers. Free", href: `/community${q({ source: "social" })}`, icon: <Icon.Mail /> },
    ...(futureFeaturesPublic() ? [{ label: "Ramadan 2027", sub: "Register your interest", href: `/ramadan${q({ utm_source: src })}`, icon: <Icon.Moon /> }] : []),
  ];
  return (
    <div className="fixed inset-0 z-[70] overflow-y-auto bg-heritage-obsidian text-heritage-ivory">
      <main className="mx-auto flex min-h-full max-w-md flex-col px-6 pb-14 pt-16">
        <header>
          <Image src="/brand/mark-email-gold.png" alt="Yaqeen Collective" width={96} height={125} priority className="h-[4.25rem] w-auto" />
          <h1 className="mt-10 text-[clamp(2.6rem,12vw,3.4rem)] font-medium leading-[0.95] tracking-[-0.055em]">Yaqeen<br />Collective</h1>
          <p className="mt-5 max-w-[19rem] text-[1.02rem] leading-relaxed text-[#9a9a9a]">Islamic lifestyle, clothing and gifting, made with intention.</p>
        </header>
        <a href={featured.href} className="group mt-12 block border-t border-white/[0.18] pt-6 transition-opacity active:opacity-60 motion-reduce:transition-none">
          <p className="text-[0.72rem] uppercase tracking-[0.3em] text-heritage-gold">{giveaway ? "Giveaway" : "Coming soon"}</p>
          <p className="mt-3 flex items-start justify-between gap-6 text-[1.9rem] font-medium leading-[1.02] tracking-[-0.045em]"><span>{featured.label}</span><span className="mt-1 text-white/60 transition-transform group-hover:translate-x-1 motion-reduce:transition-none"><Icon.Arrow /></span></p>
          <p className="mt-3 max-w-[18rem] text-[0.98rem] leading-relaxed text-[#8a8a8a]">{featured.sub}</p>
        </a>
        <nav className="mt-8 grid grid-cols-[minmax(0,1fr)]" aria-label="Links">{items.map((it) => (
          <a key={it.label} href={it.href} className="group flex items-center justify-between gap-6 border-t border-white/[0.12] py-5 transition-opacity active:opacity-60 motion-reduce:transition-none last:border-b">
            <span className="min-w-0"><span className="block text-[1.35rem] font-medium tracking-[-0.03em]">{it.label}</span><span className="mt-0.5 block truncate text-[0.9rem] text-[#7a7a7a]">{it.sub}</span></span>
            <span className="text-white/50 transition-transform group-hover:translate-x-1 motion-reduce:transition-none"><Icon.Arrow /></span>
          </a>))}</nav>
        <p className="mt-auto pt-14 text-center text-[0.7rem] tracking-[0.3em] text-[#4d4d4d]">YAQEENCOLLECTIVE.COM</p>
      </main>
    </div>
  );
}
export default function Page(props: { searchParams: Promise<Record<string, string | string[] | undefined>> }) { return <Suspense fallback={null}><Links searchParams={props.searchParams} /></Suspense>; }
