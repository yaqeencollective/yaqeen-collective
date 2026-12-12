import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { futureFeaturesPublic } from "@/lib/launch-flags";
import Link from "next/link";
import { getProduct } from "@/lib/commerce";
import { getConfig } from "@/lib/content";
import { colourHex } from "@/lib/colours";
import { formatMoney } from "@/lib/format";
import { btn } from "@/components/ui/button";
import { HeroGround, OptionalPhoto } from "@/components/optional-photo";
import { WaitlistForm } from "@/components/waitlist-form";

export const metadata: Metadata = {
  title: "Winter Collection: early access",
  description: "Heavyweight Moroccan hooded djellabas, coming soon. Choose your colour and size to get early access. Nothing is on sale yet.",
  alternates: { canonical: "/winter" },
  // Not on sale: indexed only once the owner launches it.
  robots: { index: false, follow: true },
};

const STEPS = [
  ["Tell us your colour and size", "No payment is taken and nothing is reserved."],
  ["We confirm the piece", "Fabric, weight and finish are checked on samples before anything is offered."],
  ["You hear first", "If it goes ahead, you are told before it is public."],
] as const;

export default async function WinterPage() {
  if (!futureFeaturesPublic()) notFound();
  const product = await getProduct("heavyweight-moroccan-djellaba");
  const { newsletter } = await getConfig();
  if (!product) return null;
  const colours = product.options.find((o) => o.name === "Colour")?.values ?? [];
  const sizes = product.options.find((o) => o.name === "Size")?.values ?? [];
  const pp = product.provisionalPrice;

  return (
    <div className="pb-24">
      <section className="relative isolate overflow-hidden">
        <HeroGround slot="winter.hero" />
        <div className="wrap top-pad">
          <div className="max-w-3xl pb-16 pt-14 md:pb-24 md:pt-24">
            <p className="inline-flex min-h-8 items-center rounded-full border border-line-strong px-3.5 text-meta font-medium text-white">Coming soon</p>
            <h1 className="t-hero mt-6 text-white">Winter Collection.</h1>
            <p className="t-lead mt-6 max-w-xl">Heavyweight Moroccan hooded djellabas. Choose your colour and size to get early access.</p>
            <div className="mt-9 flex flex-wrap gap-3">
              <a href="#early-access" className={btn("primary", "lg")}>Get early access</a>
              <Link href="/products/heavyweight-moroccan-djellaba" className={btn("outline", "lg")}>View the djellaba</Link>
            </div>
          </div>
        </div>
      </section>

      {/* Colours planned: flat colourways, labelled as concepts. A swatch is a colour name made visible, not a photograph. */}
      <section aria-labelledby="w-colours" className="wrap border-t border-line section-y">
        <h2 id="w-colours" className="t-display">Three colours planned.</h2>
        <p className="t-lead mt-4 max-w-xl">Colour concepts. Final shades are confirmed on the samples.</p>
        <ul className="mt-10 grid gap-3 sm:grid-cols-3">
          {colours.map((c) => (
            <li key={c}>
              <div className="aspect-[16/7] w-full border border-line sm:aspect-[3/4]" style={{ background: colourHex(c) ?? "#222" }} role="img" aria-label={`${c}, colour concept`} />
              <p className="mt-3 text-ui font-medium text-white">{c}</p>
              <p className="text-meta text-ash">Concept</p>
            </li>
          ))}
        </ul>
      </section>

      <div className="wrap"><OptionalPhoto slot="winter.studio" ratio="aspect-[4/5] md:aspect-[16/9]" /></div>

      <section id="early-access" aria-labelledby="w-access" className="wrap section-y scroll-mt-24">
        <div className="grid gap-12 border-t border-line pt-14 md:grid-cols-[1fr_1.1fr] md:gap-20">
          <div>
            <h2 id="w-access" className="t-display">Get early access.</h2>
            {pp && <p className="mt-6 tabular text-[1.25rem] font-medium text-white">{formatMoney(pp.min)} to {formatMoney(pp.max)} <span className="text-meta font-normal text-silver">provisional</span></p>}
            <p className="mt-2 text-meta text-silver">Final pricing is confirmed once the piece is sourced.</p>
            <ul className="mt-8 space-y-2.5">{product.highlights.map((h) => <li key={h} className="flex gap-3 text-ui text-white"><span className="mt-[10px] h-px w-3 shrink-0 bg-white/40" />{h}</li>)}</ul>
          </div>
          <div>
            <WaitlistForm consentText={newsletter.consentText} source="winter" product={{ handle: product.handle, title: product.title, colours, sizes }} />
          </div>
        </div>
      </section>

      <div className="wrap grid gap-3 md:grid-cols-2">
        <OptionalPhoto slot="winter.editorial" ratio="aspect-[3/2]" />
        <OptionalPhoto slot="winter.detail" ratio="aspect-[3/2]" />
      </div>

      <section aria-labelledby="w-next" className="wrap section-y">
        <h2 id="w-next" className="t-display">What happens next.</h2>
        <ol className="mt-10 grid gap-8 border-t border-line pt-8 md:grid-cols-3">
          {STEPS.map(([t, d], i) => (
            <li key={t}><span className="tabular text-meta text-ash">0{i + 1}</span><p className="mt-3 text-row font-medium text-white">{t}</p><p className="mt-1.5 text-meta text-silver">{d}</p></li>
          ))}
        </ol>
      </section>

      <section className="wrap border-t border-line section-y">
        <h2 className="t-title max-w-xl">Give it as a gift.</h2>
        <p className="t-lead mt-4 max-w-xl">Build a gift box with a djellaba, a Quran, a prayer mat and more.</p>
        <Link href="/gifts" className={btn("outline", "lg", "mt-8")}>Yaqeen Gifting</Link>
      </section>
    </div>
  );
}
