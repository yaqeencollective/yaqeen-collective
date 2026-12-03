import Link from "next/link";
import { getCollection, getProduct, formatMoney } from "@/lib/commerce";
import { getMedia } from "@/lib/content";
import type {
  BrandSection,
  ClosingSection,
  CollectionsSection,
  Cta,
  FeatureSection,
  HeroSection,
  ProductsSection,
  Section,
  StatementSection,
  ValuesSection,
} from "@/lib/content/types";
import { Media } from "@/components/ui/media";
import { Reveal } from "@/components/ui/reveal";
import { btn } from "@/components/ui/button";
import { IconArrow, IconChevron } from "@/components/ui/icons";
import { ProductRail } from "@/components/product-card";
import { Mark } from "@/components/logo";

function CtaButton({ cta, size = "lg", onMedia = false }: { cta: Cta; size?: "md" | "lg"; onMedia?: boolean }) {
  void onMedia;
  const variant = cta.style === "outline" ? "outline" : "primary";
  return (
    <Link href={cta.href} className={btn(variant, size)}>
      {cta.label}
    </Link>
  );
}

function Hero({ s }: { s: HeroSection }) {
  const center = s.align === "center";
  return (
    <section className={`relative isolate flex min-h-[100svh] overflow-hidden bg-black ${center ? "items-center" : "items-end"}`}>
      <div className="hero-media absolute inset-0 -z-10">
        <Media slot={s.media} alt="" priority sizes="100vw" />
        <div className="absolute inset-0 bg-black" style={{ opacity: Math.min(100, Math.max(0, s.overlay ?? 30)) / 100 }} />
        <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
        <div className="absolute inset-x-0 top-0 h-36 bg-gradient-to-b from-black/45 to-transparent" />
      </div>
      <div className={`hero-copy wrap w-full pb-14 pt-40 md:pb-20 ${center ? "text-center" : ""}`}>
        {s.eyebrow && <p className="animate-rise mb-5 text-[15px] font-medium text-white/80">{s.eyebrow}</p>}
        <h1 className={`t-hero animate-rise text-white ${center ? "mx-auto max-w-[14ch]" : "max-w-[12ch]"}`} style={{ animationDelay: "120ms" }}>
          {s.heading}
        </h1>
        {(s.sub || s.ctas?.length) && (
          <div className={`animate-rise mt-7 flex flex-col gap-8 md:mt-9 ${center ? "items-center" : "md:flex-row md:items-center md:gap-10"}`} style={{ animationDelay: "320ms" }}>
            {s.sub && <p className="t-lead max-w-md !text-white/80">{s.sub}</p>}
            {s.ctas && s.ctas.length > 0 && (
              <div className="flex flex-wrap gap-3">
                {s.ctas.map((c) => (
                  <CtaButton key={c.href + c.label} cta={c} onMedia />
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

function Brand({ s }: { s: BrandSection }) {
  return (
    <section className="relative flex min-h-[70svh] flex-col items-center justify-center overflow-hidden bg-black px-[var(--pad)] py-24 text-center">
      <Reveal className="flex flex-col items-center">
        <Mark metal className="h-[clamp(11rem,34vw,22rem)]" />
        {s.text && <p className="t-sub mt-12 max-w-[26ch] text-white md:mt-16">{s.text}</p>}
        {s.cta && (
          <Link href={s.cta.href} className="link mt-12 text-[18px]">
            {s.cta.label} <IconChevron size={18} />
          </Link>
        )}
      </Reveal>
    </section>
  );
}

function Statement({ s }: { s: StatementSection }) {
  return (
    <section className="section-y wrap">
      <Reveal>
        {s.eyebrow && <p className="t-label mb-6">{s.eyebrow}</p>}
        <p className="t-display max-w-[20ch] text-white">{s.text}</p>
        {s.cta && (
          <Link href={s.cta.href} className="link mt-10 text-[17px]">
            {s.cta.label} <IconChevron size={18} />
          </Link>
        )}
      </Reveal>
    </section>
  );
}

async function Feature({ s }: { s: FeatureSection }) {
  const product = s.product ? await getProduct(s.product) : null;
  const body = s.body ?? product?.summary;
  const layout = s.layout ?? "split";

  if (layout === "overlay") {
    return (
      <section className="relative isolate flex min-h-[80svh] items-end overflow-hidden bg-black">
        <div className="absolute inset-0 -z-10">
          <Media slot={s.media} fallbackSrc={product?.images[0]?.url} alt={product?.title ?? s.heading} sizes="100vw" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
        </div>
        <div className="wrap w-full pb-12 pt-32 md:pb-16">
          {s.eyebrow && <p className="mb-4 text-[15px] font-medium text-white/80">{s.eyebrow}</p>}
          <h2 className="t-display max-w-[14ch] text-white">{s.heading}</h2>
          {body && <p className="t-lead mt-5 max-w-md !text-white/80">{body}</p>}
          {s.cta && <div className="mt-8"><CtaButton cta={s.cta} onMedia /></div>}
        </div>
      </section>
    );
  }

  const reverse = layout === "split-reverse";
  const hasPicture = Boolean(product?.images[0]?.url) || Boolean(s.media && (await getMedia(s.media)));
  if (!hasPicture) {
    return (
      <section className="wrap section-y">
        {s.eyebrow && <p className="t-label mb-5">{s.eyebrow}</p>}
        <h2 className="t-display max-w-[16ch] text-white">{s.heading}</h2>
        {body && <p className="t-lead mt-6 max-w-md">{body}</p>}
        {s.cta && <div className="mt-8"><CtaButton cta={s.cta} /></div>}
      </section>
    );
  }
  return (
    <section className="grid bg-black md:min-h-[88svh] md:grid-cols-2">
      <div className={`relative aspect-square overflow-hidden bg-obsidian md:aspect-auto ${reverse ? "md:order-2" : ""}`}>
        <Media slot={s.media} fallbackSrc={product?.images[0]?.url} alt={product?.title ?? s.heading} sizes="(min-width:768px) 50vw, 100vw" />
      </div>
      <div className="flex items-center px-[var(--pad)] py-16 md:py-24">
        <Reveal className={`w-full max-w-[34rem] ${reverse ? "md:mr-auto" : "md:ml-0"}`}>
          {s.eyebrow && <p className="t-label mb-5">{s.eyebrow}</p>}
          <h2 className="t-display text-white">{s.heading}</h2>
          {body && <p className="t-lead mt-6 max-w-md">{body}</p>}
          {product && <p className="tabular mt-6 text-[17px] text-white">{formatMoney(product.priceRange.min)}</p>}
          {s.cta && <div className="mt-8"><CtaButton cta={s.cta} /></div>}
        </Reveal>
      </div>
    </section>
  );
}

async function Products({ s }: { s: ProductsSection }) {
  const data = await getCollection(s.collection);
  if (!data || data.products.length === 0) return null;
  return (
    <section className="wrap py-[clamp(4rem,9vw,8rem)]">
      <ProductRail
        products={data.products.slice(0, s.limit ?? 8)}
        header={
          <Reveal>
            {s.eyebrow && <p className="t-label mb-4">{s.eyebrow}</p>}
            <h2 className="t-display max-w-[18ch] text-white">{s.heading}</h2>
            {s.cta && (
              <Link href={s.cta.href} className="link mt-5 text-[17px]">
                {s.cta.label} <IconChevron size={18} />
              </Link>
            )}
          </Reveal>
        }
      />
    </section>
  );
}

async function Collections({ s }: { s: CollectionsSection }) {
  const rows = await Promise.all(
    s.items.map(async (i) => {
      const c = await getCollection(i.handle);
      return { ...i, count: c?.products.length ?? 0, fallback: c?.products[0]?.images[0]?.url ?? null };
    }),
  );
  const head = (
    <Reveal className="mb-8 md:mb-12">
      {s.heading && <h2 className="t-display text-white">{s.heading}</h2>}
      {s.sub && <p className="t-lead mt-3 max-w-xl">{s.sub}</p>}
    </Reveal>
  );

  if (s.layout === "index") {
    return (
      <section className="wrap section-y !pt-0">
        {head}
        <ul className="border-t border-line">
          {rows.map((c) => (
            <li key={c.handle} className="border-b border-line">
              <Link href={`/collections/${c.handle}`} className="group grid grid-cols-[1fr_auto] items-center gap-6 py-5 md:py-7">
                <h3 className="t-display transition-transform duration-500 ease-[var(--ease-ios)] group-hover:translate-x-3">{c.title}</h3>
                <span className="flex items-center gap-4 text-ash"><span className="tabular text-[15px]">{c.count}</span><IconArrow size={22} className="text-white" /></span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    );
  }

  // Tiles: photography is visible by default on every device (no hover needed).
  return (
    <section className="wrap py-[clamp(3rem,7vw,6rem)]">
      {head}
      <ul className="grid grid-cols-2 gap-x-3 gap-y-8 md:gap-x-5 lg:grid-cols-4">
        {rows.map((c, i) => (
          <li key={c.handle}>
            <Link href={`/collections/${c.handle}`} className="group block">
              <div className="scroll-reveal relative aspect-[4/5] overflow-hidden bg-obsidian" style={{ ["--i" as string]: i }}>
                <div className="zoom absolute inset-0">
                  <Media slot={c.media} fallbackSrc={c.fallback} alt="" sizes="(min-width:1024px) 25vw, 50vw" />
                </div>
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent opacity-80" />
              </div>
              <div className="mt-4 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="t-sub">{c.title}</h3>
                  {c.blurb && <p className="t-small mt-1">{c.blurb}</p>}
                </div>
                <IconArrow size={20} className="mt-1.5 shrink-0 text-white transition-transform duration-500 ease-[var(--ease-ios)] group-hover:translate-x-1" />
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Values({ s }: { s: ValuesSection }) {
  return (
    <section className="wrap pb-[clamp(4rem,8vw,7rem)] pt-4">
      <ul className="grid grid-cols-2 gap-x-6 gap-y-10 border-t border-line pt-10 lg:grid-cols-4">
        {s.items.map((v) => (
          <li key={v.title}>
            <h3 className="text-[15px] font-medium text-white">{v.title}</h3>
            <p className="mt-1.5 max-w-[16rem] text-[14px] leading-snug text-silver">{v.text}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Closing({ s }: { s: ClosingSection }) {
  return (
    <section className="section-y wrap text-center">
      <Reveal>
        <h2 className="t-hero mx-auto max-w-[10ch] text-white" style={{ fontSize: "clamp(3rem, 10vw, 8.5rem)" }}>
          {s.heading}
        </h2>
        {s.cta && <div className="mt-10 flex justify-center"><CtaButton cta={s.cta} /></div>}
      </Reveal>
    </section>
  );
}

export function SectionView({ section }: { section: Section }) {
  switch (section.type) {
    case "hero": return <Hero s={section} />;
    case "brand": return <Brand s={section} />;
    case "statement": return <Statement s={section} />;
    case "feature": return <Feature s={section} />;
    case "products": return <Products s={section} />;
    case "collections": return <Collections s={section} />;
    case "values": return <Values s={section} />;
    case "closing": return <Closing s={section} />;
  }
}
