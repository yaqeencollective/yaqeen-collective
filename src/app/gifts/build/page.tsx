import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { futureFeaturesPublic } from "@/lib/launch-flags";
import { Suspense } from "react";
import { getProducts } from "@/lib/commerce";
import { getConfig } from "@/lib/content";
import { cachedGiftConfig } from "@/lib/gifts/load";
import { presetToSelection } from "@/lib/gifts/engine";
import { slimProduct } from "@/lib/gifts/slim";
import { GiftBuilder, type BuilderPreset } from "@/components/gift-builder";

export const metadata: Metadata = {
  title: "Build your gift box",
  description: "Choose a box, the pieces inside and a personal message. See the total as you build.",
  alternates: { canonical: "/gifts/build" },
  // Gift boxes are not on sale: the configurator is a working preview until the owner launches them.
  robots: { index: false, follow: true },
};

async function Builder({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [sp, all, { newsletter }] = await Promise.all([searchParams, getProducts(), getConfig()]);
  const config = await cachedGiftConfig();
  const products = all.filter((p) => p.giftCategory).map(slimProduct);
  const presets: BuilderPreset[] = config.presets.map((pr) => {
    const { selection, unresolved } = presetToSelection(pr, products);
    return { key: pr.key, title: pr.title, blurb: pr.blurb, status: pr.status, boxId: pr.boxId, items: selection.items, unresolved };
  });
  const want = typeof sp.preset === "string" ? presets.find((p) => p.key === sp.preset && p.status === "live") : undefined;
  const initial = want ? { boxId: want.boxId, items: want.items, message: "", presetKey: want.key } : { boxId: config.boxes[0]?.id ?? "", items: [], message: "", presetKey: null };
  return <GiftBuilder config={config} products={products} presets={presets} initial={initial} consentText={newsletter.consentText} />;
}

export default function BuildPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  if (!futureFeaturesPublic()) notFound();
  return (
    <div className="wrap top-pad pb-28 lg:pb-24">
      <header className="max-w-3xl pt-12 md:pt-16">
        <p className="t-label mb-4">Yaqeen Gifting</p>
        <h1 className="t-display text-white">Build your gift box.</h1>
        <p className="t-lead mt-5 max-w-xl">Choose a box, the pieces inside and a personal message. The total updates as you build.</p>
      </header>
      <div className="mt-12 border-t border-line pt-12">
        <Suspense fallback={<div className="h-[60vh]" aria-busy="true" />}><Builder searchParams={searchParams} /></Suspense>
      </div>
    </div>
  );
}
