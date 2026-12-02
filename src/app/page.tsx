import Link from "next/link";
import { getCollection, getCollections, getProducts, formatMoney } from "@/lib/commerce";
import { getText } from "@/lib/content";
import { Media } from "@/components/ui/media";
import { Reveal } from "@/components/ui/reveal";
import { TextReveal } from "@/components/ui/text-reveal";
import { btn } from "@/components/ui/button";
import { IconArrow, IconArrowUpRight } from "@/components/ui/icons";
import { ProductRail } from "@/components/product-card";
import site from "../../data/site.json";

/** Tile layout for the bento grid (desktop 12-col). Handles missing collections gracefully. */
const BENTO: { handle: string; label: string; blurb: string; span: string; aspect: string }[] = [
  { handle: "signature-shemaghs", label: "Shemaghs", blurb: "Signature & lightweight", span: "sm:col-span-2 lg:col-span-6 lg:row-span-2", aspect: "aspect-[4/5] lg:aspect-auto" },
  { handle: "saudi-thobes", label: "Thobes", blurb: "Classic Saudi fit", span: "sm:col-span-2 lg:col-span-6", aspect: "aspect-[5/4] lg:aspect-auto" },
  { handle: "kufis", label: "Kufis", blurb: "Masri banded", span: "lg:col-span-3", aspect: "aspect-square lg:aspect-auto" },
  { handle: "prayer-essentials", label: "Prayer essentials", blurb: "Salah, wherever you are", span: "lg:col-span-3", aspect: "aspect-square lg:aspect-auto" },
];

function Stat({ value, unit, label }: { value: string; unit?: string; label: string }) {
  return (
    <div className="border-t border-line pt-6">
      <p className="display tabular text-[clamp(2.75rem,6vw,4.5rem)] text-snow">
        {value}
        {unit && <span className="ml-1 text-[0.4em] font-medium text-gold">{unit}</span>}
      </p>
      <p className="mt-3 max-w-[14rem] text-sm leading-snug text-silver">{label}</p>
    </div>
  );
}

export default async function Home() {
  const [heading, sub, kicker, statement, storyKicker, storyHeading, ctaHeading] = await Promise.all([
    getText("home.hero.heading"),
    getText("home.hero.sub"),
    getText("home.hero.kicker"),
    getText("home.statement"),
    getText("home.story.kicker"),
    getText("home.story.heading"),
    getText("home.cta.heading"),
  ]);
  const [products, collections, shemaghs] = await Promise.all([
    getProducts(),
    getCollections(),
    getCollection("signature-shemaghs"),
  ]);
  const byHandle = (h: string) => products.find((p) => p.handle === h);
  const spotlight = byHandle("white-saudi-thobe-ad-daffa") ?? products.find((p) => p.type === "Thobe") ?? products[0];
  const railProducts = [
    ...(shemaghs?.products ?? []),
    ...products.filter((p) => p.handle.startsWith("an-nur") || p.handle.startsWith("al-layl")),
  ].filter((p, i, a) => a.findIndex((x) => x.handle === p.handle) === i);
  const firstImage = async (handle: string) => {
    const c = collections.find((x) => x.handle === handle);
    return products.find((p) => p.handle === c?.productHandles[0])?.images[0]?.url ?? null;
  };
  const tileImages = await Promise.all(BENTO.map((b) => firstImage(b.handle)));

  return (
    <>
      {/* ───────── Hero ───────── */}
      <section className="grain relative isolate flex min-h-[100svh] items-end overflow-hidden bg-black">
        <div className="absolute inset-0 -z-10">
          <Media slot="home.hero.video" variant="hero" priority />
          <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-black/10 to-black" />
          <div className="absolute inset-0 bg-gradient-to-r from-black/60 via-transparent to-transparent" />
        </div>

        <div className="mx-auto w-full max-w-[1400px] px-5 pb-28 pt-40 lg:px-10 lg:pb-24">
          <p className="animate-rise kicker flex items-center gap-3" style={{ animationDelay: "150ms" }}>
            <span className="h-px w-8 bg-gold/70" />
            {kicker}
          </p>
          <h1
            className="display animate-rise mt-6 max-w-[14ch] text-[clamp(3.6rem,12.5vw,10.5rem)] text-snow"
            style={{ animationDelay: "280ms" }}
          >
            {heading}
          </h1>
          <div className="animate-rise mt-8 flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between" style={{ animationDelay: "480ms" }}>
            <div className="max-w-md">
              <p className="text-lg leading-snug text-silver sm:text-xl">{sub}</p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link href="/shop" className={btn("primary", "lg")}>
                  Shop the collection
                </Link>
                <Link href="/pages/about" className={btn("glass", "lg")}>
                  Our story
                </Link>
              </div>
            </div>
            <div className="hidden items-center gap-6 text-sm text-silver lg:flex">
              <span className="flex items-center gap-2">
                <span className="text-gold">★</span>
                <span className="tabular font-semibold text-snow">{site.reviews.average}</span>
                <span>· {site.reviews.count} verified reviews</span>
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* ───────── Statement ───────── */}
      <section className="mx-auto max-w-[1400px] px-5 py-32 lg:px-10 lg:py-48">
        <Reveal>
          <p className="kicker flex items-center gap-3">
            <span className="h-px w-8 bg-gold/70" />
            Yaqeen · <span className="font-arabic text-[0.95rem] tracking-normal">يقين</span> · certainty
          </p>
        </Reveal>
        <TextReveal text={statement} className="headline mt-10 max-w-[22ch] text-[clamp(2.4rem,6.4vw,6rem)] text-snow lg:max-w-[20ch]" />
      </section>

      {/* ───────── Spotlight ───────── */}
      {spotlight && (
        <section className="mx-auto max-w-[1400px] px-3 lg:px-10">
          <Reveal>
            <div className="sheen relative overflow-hidden rounded-[2rem] bg-charcoal ring-hair lg:rounded-[2.75rem]">
              <div className="grid lg:grid-cols-2">
                <div className="relative z-10 flex flex-col justify-between gap-16 p-8 sm:p-12 lg:p-16">
                  <p className="kicker">The Thobe</p>
                  <div>
                    <h2 className="display text-[clamp(2.4rem,5vw,4.5rem)]">{spotlight.title}</h2>
                    <p className="mt-5 max-w-md text-base leading-relaxed text-silver sm:text-lg">{spotlight.summary}</p>
                    <p className="tabular mt-6 text-lg font-medium text-snow">{formatMoney(spotlight.priceRange.min)}</p>
                    <div className="mt-8 flex flex-wrap items-center gap-3">
                      <Link href={`/products/${spotlight.handle}`} className={btn("primary", "lg")}>
                        Choose your size
                      </Link>
                      <Link href="/collections/saudi-thobes" className={btn("outline", "lg")}>
                        View thobes
                      </Link>
                    </div>
                  </div>
                </div>
                <div className="relative aspect-[4/5] lg:aspect-auto lg:min-h-[680px]">
                  <Media
                    slot="home.spotlight.image"
                    fallbackSrc={spotlight.images[0]?.url}
                    alt={spotlight.title}
                    sizes="(min-width:1024px) 50vw, 100vw"
                    variant="tile"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-charcoal via-transparent to-transparent lg:bg-gradient-to-r" />
                </div>
              </div>
            </div>
          </Reveal>
        </section>
      )}

      {/* ───────── Shemagh rail ───────── */}
      {railProducts.length > 0 && (
        <section className="mx-auto max-w-[1400px] px-5 pt-32 lg:px-10 lg:pt-44">
          <Reveal className="mb-10 flex items-end justify-between gap-6">
            <div>
              <p className="kicker">The Shemagh</p>
              <h2 className="headline mt-4 max-w-[16ch] text-[clamp(2rem,4.6vw,3.75rem)]">Woven for Jumu&apos;ah, Eid and every day.</h2>
            </div>
            <Link href="/collections/signature-shemaghs" className="hidden shrink-0 items-center gap-2 text-sm font-medium text-silver transition-colors hover:text-snow sm:flex">
              View all <IconArrow size={16} />
            </Link>
          </Reveal>
          <Reveal delay={120}>
            <ProductRail products={railProducts} />
          </Reveal>
        </section>
      )}

      {/* ───────── Collections bento ───────── */}
      <section className="mx-auto max-w-[1400px] px-5 pt-32 lg:px-10 lg:pt-44">
        <Reveal className="mb-10">
          <p className="kicker">Explore</p>
          <h2 className="headline mt-4 text-[clamp(2rem,4.6vw,3.75rem)]">Everything, considered.</h2>
        </Reveal>
        <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-12 lg:gap-4 lg:[grid-auto-rows:minmax(280px,1fr)]">
          {BENTO.map((b, i) => (
            <Reveal key={b.handle} delay={i * 90} className={`min-w-0 ${i < 2 ? "col-span-2" : ""} ${b.span}`}>
              <Link
                href={`/collections/${b.handle}`}
                className={`group relative block h-full overflow-hidden rounded-[2rem] bg-charcoal ring-hair ${b.aspect}`}
              >
                <div className="absolute inset-0 transition-transform duration-[1200ms] ease-[var(--ease-out-expo)] group-hover:scale-[1.04]">
                  <Media
                    slot={`home.collection.${b.handle}`}
                    fallbackSrc={tileImages[i]}
                    alt={b.label}
                    sizes="(min-width:1024px) 50vw, 100vw"
                    variant="tile"
                  />
                </div>
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent" />
                <div className={`absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 ${i < 2 ? "p-6 lg:p-8" : "p-5"}`}>
                  <div>
                    <h3 className={`headline text-snow ${i < 2 ? "text-[1.6rem] lg:text-[2rem]" : "text-[1.35rem]"}`}>{b.label}</h3>
                    <p className="mt-1 text-sm text-silver">{b.blurb}</p>
                  </div>
                  <span className="glass-light flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-snow transition-[transform,background-color] duration-500 ease-[var(--ease-ios)] group-hover:rotate-45 group-hover:bg-snow group-hover:text-black">
                    <IconArrowUpRight size={18} />
                  </span>
                </div>
              </Link>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ───────── Proof ───────── */}
      <section className="mx-auto max-w-[1400px] px-5 pt-32 lg:px-10 lg:pt-44">
        <div className="grid grid-cols-2 gap-x-6 gap-y-12 lg:grid-cols-4 lg:gap-x-10">
          <Reveal><Stat value={String(site.reviews.average)} unit="/5" label={`Average from ${site.reviews.count} verified customer reviews`} /></Reveal>
          <Reveal delay={80}><Stat value={`£${site.shipping.freeThresholdGBP}`} label="Free UK delivery when you spend over" /></Reveal>
          <Reveal delay={160}><Stat value="14" unit="days" label="To return anything unworn, in its original packaging" /></Reveal>
          <Reveal delay={240}><Stat value="1–3" unit="days" label="Typical dispatch time on in-stock orders" /></Reveal>
        </div>
      </section>

      {/* ───────── Story ───────── */}
      <section className="mx-auto max-w-[1400px] px-3 pt-32 lg:px-10 lg:pt-44">
        <Reveal>
          <div className="grid items-stretch gap-3.5 lg:grid-cols-[1fr_1.05fr] lg:gap-4">
            <div className="relative aspect-[4/5] overflow-hidden rounded-[2rem] bg-charcoal ring-hair lg:aspect-auto lg:min-h-[640px]">
              <Media slot="home.story.image" alt="Yaqeen Collective" sizes="(min-width:1024px) 45vw, 100vw" variant="tile" />
            </div>
            <div className="sheen flex flex-col justify-between gap-16 rounded-[2rem] bg-charcoal p-8 ring-hair sm:p-12 lg:p-16">
              <p className="kicker">{storyKicker}</p>
              <div>
                <h2 className="headline text-[clamp(2rem,4.2vw,3.5rem)]">{storyHeading}</h2>
                <div className="mt-6 space-y-4 text-base leading-relaxed text-silver sm:text-lg">
                  {site.brand.about.map((t) => (
                    <p key={t}>{t}</p>
                  ))}
                </div>
                <Link href="/pages/about" className={btn("outline", "lg", "mt-10")}>
                  Read our story <IconArrow size={16} />
                </Link>
              </div>
            </div>
          </div>
        </Reveal>
      </section>

      {/* ───────── Closing ───────── */}
      <section className="relative isolate overflow-hidden px-5 pb-8 pt-40 text-center lg:pt-56">
        <div aria-hidden className="absolute left-1/2 top-1/2 -z-10 h-[60vmin] w-[90vmin] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-60" style={{ background: "radial-gradient(closest-side, rgba(197,172,128,0.16), transparent)" }} />
        <Reveal>
          <h2 className="display mx-auto max-w-[12ch] text-[clamp(3rem,10vw,8rem)]">{ctaHeading}</h2>
          <div className="mt-10 flex justify-center">
            <Link href="/shop" className={btn("primary", "lg")}>
              Shop now
            </Link>
          </div>
        </Reveal>
      </section>
    </>
  );
}
