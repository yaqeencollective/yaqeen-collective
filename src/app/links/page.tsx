import type { Metadata } from "next";
import { Suspense } from "react";
import { loadCommunityConfig } from "@/lib/community-config";
import { futureFeaturesPublic } from "@/lib/launch-flags";

export const metadata: Metadata = { openGraph: { images: [{ url: "/og/links.png", width: 1200, height: 630, alt: "Yaqeen Collective" }] }, twitter: { card: "summary_large_image", images: ["/og/links.png"] }, title: { absolute: "Yaqeen Collective | Islamic lifestyle, clothing and gifting" }, description: "Shop Yaqeen, join the community and follow the WhatsApp Channel.", alternates: { canonical: "/links" } };
const row = "press flex min-h-14 items-center justify-between border border-line-strong px-5 text-ui text-white";

async function Links({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams; const cfg = await loadCommunityConfig();
  const keep = new URLSearchParams(); for (const k of ["utm_source", "utm_medium", "utm_campaign", "campaign", "ref"]) { const v = sp[k]; if (typeof v === "string" && v) keep.set(k, v.slice(0, 60)); }
  const src = typeof sp.utm_source === "string" ? sp.utm_source.replace(/[^\w-]/g, "").slice(0, 30) : "links";
  const q = (extra: Record<string, string>) => { const p = new URLSearchParams(keep); for (const [k, v] of Object.entries(extra)) p.set(k, v); return `?${p}`; };
  const items: [string, string, string][] = [
    ["Shop the collection", `/shop${q({ utm_source: src, utm_medium: "social" })}`, "→"],
    ["Join the Yaqeen community", `/community${q({ source: "social" })}`, "Free"],
    ...(cfg.whatsappChannelUrl ? [["Follow on WhatsApp", `/go/whatsapp/channel?source=${src}`, "→"] as [string, string, string]] : []),
    ["The Winter Collection", `/winter-drop${q({ utm_source: src })}`, "Register"],
    ...(futureFeaturesPublic() ? [["Ramadan 2027", `/ramadan${q({ utm_source: src })}`, "→"] as [string, string, string]] : []),
  ];
  return (
    <main className="mx-auto flex min-h-[70svh] max-w-md flex-col items-center px-5 pb-24 pt-20">
      <h1 className="mt-10 text-center text-[2rem] font-semibold tracking-[-0.035em] text-white">Yaqeen Collective</h1>
      <p className="mt-2 text-center text-meta text-silver">Islamic lifestyle, clothing and gifting.</p>
      <nav className="mt-10 grid w-full gap-3" aria-label="Links">{items.map(([label, href, tag]) => <a key={label} href={href} className={row}><span>{label}</span><span className="text-silver">{tag}</span></a>)}</nav>
    </main>
  );
}
export default function Page(props: { searchParams: Promise<Record<string, string | string[] | undefined>> }) { return <Suspense fallback={null}><Links searchParams={props.searchParams} /></Suspense>; }
