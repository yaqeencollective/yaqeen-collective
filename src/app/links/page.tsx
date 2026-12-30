import type { Metadata } from "next";
import Image from "next/image";
import { Suspense } from "react";
import { LinksBeacon } from "@/components/links-beacon";
import { linkOut, parseLinks, trafficSource, type LinkItem } from "@/lib/links";

export const metadata: Metadata = {
  openGraph: { images: [{ url: "/og/links.png", width: 1200, height: 630, alt: "Yaqeen Collective" }] }, twitter: { card: "summary_large_image", images: ["/og/links.png"] },
  title: { absolute: "Yaqeen Collective | Islamic lifestyle, clothing and gifting" }, description: "Join the WhatsApp Channel and our first giveaway, join the community and see the Winter Collection.", alternates: { canonical: "/links" },
};

/** The links come from Admin > Growth > Links (config.links); with no database they fall back to the defaults. */
async function loadLinks(): Promise<LinkItem[]> {
  if (process.env.COMMERCE_PROVIDER !== "supabase" || !process.env.SUPABASE_SERVICE_ROLE_KEY) return parseLinks(null).links;
  try { const { createServerClient } = await import("@/lib/supabase/server"); const { data } = await createServerClient().from("site_content").select("value").eq("key", "config.links").maybeSingle(); return parseLinks(data?.value ?? null).links; } catch { return parseLinks(null).links; }
}
const Arrow = () => <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden><path d="M4 10h12m-5-5 5 5-5 5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>;

async function Links({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams; const source = trafficSource(sp); const all = (await loadLinks()).filter((l) => !l.hidden);
  const featured = all.find((l) => l.featured); const rest = all.filter((l) => l !== featured);
  return (
    <div className="fixed inset-0 z-[70] overflow-y-auto bg-black text-white">
      <LinksBeacon source={source} />
      <main className="mx-auto flex min-h-full max-w-md flex-col px-6 pb-10 pt-12">
        <header className="flex items-center gap-4">
          <Image src="/brand/mark-email-gold.png" alt="" width={96} height={125} priority className="h-[3.4rem] w-auto" />
          <div><h1 className="text-[1.5rem] font-[620] leading-none tracking-[-0.04em]">Yaqeen Collective</h1><p className="mt-1.5 text-[0.92rem] tracking-[-0.011em] text-white/50">Islamic lifestyle, clothing and gifting.</p></div>
        </header>
        {featured && (
          <a href={linkOut(featured.id, source)} className="press mt-10 flex min-h-[5.6rem] items-center justify-between gap-5 rounded-[1.4rem] bg-white px-6 py-5 text-black transition-opacity active:opacity-80 motion-reduce:transition-none">
            <span className="min-w-0"><span className="block text-[1.4rem] font-[620] leading-[1.05] tracking-[-0.04em]">{featured.label}</span>{featured.sub && <span className="mt-1.5 block text-[0.95rem] leading-snug tracking-[-0.011em] text-black/60">{featured.sub}</span>}</span>
            <span className="shrink-0 text-black"><Arrow /></span>
          </a>
        )}
        <nav className="mt-4" aria-label="Links">
          {rest.map((l) => (
            <a key={l.id} href={linkOut(l.id, source)} className="press group flex min-h-[4.6rem] items-center justify-between gap-5 border-t border-white/[0.12] py-4 last:border-b transition-opacity active:opacity-60 motion-reduce:transition-none">
              <span className="min-w-0"><span className="block text-[1.15rem] font-medium tracking-[-0.03em]">{l.label}</span>{l.sub && <span className="mt-0.5 block text-[0.9rem] leading-snug text-white/45">{l.sub}</span>}</span>
              <span className="shrink-0 text-white/45 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"><Arrow /></span>
            </a>))}
        </nav>
        <p className="mt-auto pt-12 text-center text-[0.68rem] tracking-[0.3em] text-white/30">YAQEENCOLLECTIVE.COM</p>
      </main>
    </div>
  );
}
export default function Page(props: { searchParams: Promise<Record<string, string | string[] | undefined>> }) { return <Suspense fallback={null}><Links searchParams={props.searchParams} /></Suspense>; }
