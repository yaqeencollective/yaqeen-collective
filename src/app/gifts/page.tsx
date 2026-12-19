import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { futureFeaturesPublic } from "@/lib/launch-flags";
import Link from "next/link";
import { getProducts } from "@/lib/commerce";
import { cachedGiftConfig } from "@/lib/gifts/load";
import { evaluateSelection, presetToSelection } from "@/lib/gifts/engine";
import { formatMoney } from "@/lib/format";
import { btn } from "@/components/ui/button";
import { HeroGround, OptionalPhoto } from "@/components/optional-photo";

export const metadata: Metadata = {
  title: "Yaqeen Gifting",
  description: "Personalised and curated luxury gift boxes. Build your own, or start from a curated box.",
  alternates: { canonical: "/gifts" },
  // Not on sale yet: indexed only once the owner launches gift boxes.
  robots: { index: false, follow: true },
};

const STEPS = [
  ["Choose a box", "Three sizes. The space meter stops you choosing more than a box can hold."],
  ["Choose the pieces", "Quran, prayer mat, kufi, shemagh, thobe, djellaba. Pick colours and sizes freely."],
  ["Add a message", "A personal note on a card inside the box."],
] as const;

export default async function GiftsPage() {
  if (!futureFeaturesPublic()) notFound();
  const [all, config] = await Promise.all([getProducts(), cachedGiftConfig()]);
  const products = all.filter((p) => p.giftCategory);
  const rows = config.presets.map((pr) => {
    const { selection, unresolved } = presetToSelection(pr, products);
    const ev = evaluateSelection(selection, products, config);
    return { pr, ev, unresolved };
  });

  return (
    <div className="pb-24">
      <section className="relative isolate overflow-hidden">
        <HeroGround slot="gifts.hero" />
        <div className="wrap top-pad">
          <div className="max-w-3xl pb-16 pt-14 md:pb-24 md:pt-24">
            <p className="t-label mb-5">Yaqeen Gifting</p>
            <h1 className="t-hero text-white">Personalised and curated gift boxes.</h1>
            <p className="t-lead mt-6 max-w-xl">Build your own, or start from a curated box and change anything.</p>
            <div className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-3">
              <Link href="/gifts/build" className={btn("primary", "lg")}>Build your gift box</Link>
              {!config.purchasingEnabled && <p className="text-meta text-silver">Gift boxes are not on sale yet. Build one and register for early access.</p>}
            </div>
          </div>
        </div>
      </section>

      <div className="wrap"><OptionalPhoto slot="gifts.box" ratio="aspect-[4/5] md:aspect-[16/9]" /></div>

      <section aria-labelledby="g-curated" className="wrap section-y">
        <h2 id="g-curated" className="t-display">Curated boxes.</h2>
        <p className="t-lead mt-4 max-w-xl">A considered starting point. Open any of them in the builder and change what you like.</p>
        <ul className="mt-10 divide-y divide-line border-y border-line">
          {rows.map(({ pr, ev, unresolved }) => {
            const live = pr.status === "live" && ev.lines.length > 0;
            return (
              <li key={pr.key} className="grid gap-4 py-7 md:grid-cols-[1fr_1.4fr_auto] md:items-center md:gap-10">
                <div>
                  <h3 className="t-sub">{pr.title}</h3>
                  {pr.blurb && <p className="mt-1.5 text-meta text-silver">{pr.blurb}</p>}
                </div>
                <p className="text-meta text-silver">
                  {live ? ev.lines.map((l) => `${l.quantity > 1 ? `${l.quantity} x ` : ""}${l.title}${l.variantTitle !== "Default" ? `, ${l.variantTitle}` : ""}`).join(" · ") : "Planned"}
                  {live && unresolved.length > 0 && <span className="text-ash"> · some pieces to be added</span>}
                </p>
                <div className="flex items-center justify-between gap-6 md:justify-end">
                  {live && <p className="tabular text-ui text-white">{formatMoney({ amount: (ev.pricing.totalPence / 100).toFixed(2), currencyCode: "GBP" })}{ev.pricing.provisional && <span className="text-meta font-normal text-silver"> provisional</span>}</p>}
                  {live && <Link href={`/gifts/build?preset=${pr.key}`} className={btn("outline", "md")}>Start from this box</Link>}
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <div className="wrap grid gap-3 md:grid-cols-2">
        <OptionalPhoto slot="gifts.editorial" ratio="aspect-[3/2]" />
        <OptionalPhoto slot="gifts.detail" ratio="aspect-[3/2]" />
      </div>

      <section aria-labelledby="g-how" className="wrap section-y">
        <h2 id="g-how" className="t-display">How it works.</h2>
        <ol className="mt-10 grid gap-8 border-t border-line pt-8 md:grid-cols-3">
          {STEPS.map(([t, d], i) => (
            <li key={t}><span className="tabular text-meta text-ash">0{i + 1}</span><p className="mt-3 text-row font-medium text-white">{t}</p><p className="mt-1.5 text-meta text-silver">{d}</p></li>
          ))}
        </ol>
      </section>

      <section className="wrap border-t border-line section-y">
        <h2 className="t-title max-w-xl">Winter Collection.</h2>
        <p className="t-lead mt-4 max-w-xl">Heavyweight Moroccan hooded djellabas, coming soon. They can go in a gift box.</p>
        <Link href="/winter" className={btn("outline", "lg", "mt-8")}>Get early access</Link>
      </section>
    </div>
  );
}
