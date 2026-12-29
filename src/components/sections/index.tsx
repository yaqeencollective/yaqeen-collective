import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { getCollection, getProduct, getPublicCollectionHandles, formatMoney } from "@/lib/commerce";
import { getMedia } from "@/lib/content";
import type {
  BrandSection,
  ClosingSection,
  CollectionsSection,
  Cta,
  FeatureSection,
  HeroSection,
  OccasionsSection,
  ReviewsSection,
  TrustSection,
  ProductsSection,
  Section,
  StatementSection,
  ValuesSection,
} from "@/lib/content/types";
import { Media } from "@/components/ui/media";
import { Reveal } from "@/components/ui/reveal";
import { btn } from "@/components/ui/button";
import { Magnet } from "@/components/ui/magnet";
import { Words, ScrollWords } from "@/components/ui/words";
import { IconArrow, IconChevron } from "@/components/ui/icons";
import { ProductRail } from "@/components/product-card";
import { Mark } from "@/components/logo";
import { occasionVisible } from "@/lib/occasions";
import { cardImage, galleryOrder } from "@/lib/media-roles";
import { CollectionTiles } from "@/components/collection-tiles";
import { CommunityBlock } from "@/components/community-block";
import { SmartImage } from "@/components/ui/smart-image";
import { IconStar } from "@/components/ui/icons";
import { getConfig } from "@/lib/content";
import { resolveSignup } from "@/lib/signup";
import { issuanceReady } from "@/lib/welcome-code";
import { summarise } from "@/lib/reviews";
import { loadReviews } from "@/lib/reviews-source";
import site from "../../../data/site.json";
import { checkoutIsLive } from "@/lib/launch-flags";

function CtaButton({ cta, size = "lg", onMedia = false }: { cta: Cta; size?: "md" | "lg"; onMedia?: boolean }) {
  void onMedia;
  const variant = cta.style === "outline" ? "outline" : "primary";
  return (
    <Magnet>
      <Link href={cta.href} className={`group ${btn(variant, size)}`}>
        {cta.label}
        <IconArrow size={size === "lg" ? 18 : 16} className="transition-transform duration-[var(--dur-ui)] ease-[var(--ease-out)] [@media(hover:hover)]:group-hover:translate-x-1" />
      </Link>
    </Magnet>
  );
}

function Hero({ s }: { s: HeroSection }) {
  const center = s.align === "center";
  return (
    <section className={`sticky top-0 isolate flex min-h-[100svh] overflow-hidden bg-black ${center ? "items-center" : "items-end"}`}>
      <div className="hero-media absolute inset-0 -z-10">
        <div className="hero-dim absolute inset-0">
          <div className="hero-settle absolute inset-0">
            <Media slot={s.media} alt="" priority sizes="100vw" />
          </div>
          <div className="hero-veil absolute inset-0 bg-black" aria-hidden />
        </div>
        <div className="absolute inset-0 bg-black" style={{ opacity: Math.min(100, Math.max(0, s.overlay ?? 30)) / 100 }} />
        <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
        <div className="absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-black/60 to-transparent" />
      </div>
      <div className={`hero-copy pointer-events-none wrap w-full pb-14 pt-40 md:pb-20 [@media(max-height:480px)]:pb-8 [@media(max-height:480px)]:pt-24 ${center ? "text-center" : ""}`}>
        {s.eyebrow && <p className="mb-5 text-ui font-medium text-white/80 [animation:line-in_700ms_var(--ease-out)_both]">{s.eyebrow}</p>}
        <h1 className={`t-hero text-white ${center ? "mx-auto max-w-[14ch]" : "max-w-[12ch]"}`}>
          <Words text={s.heading} start={160} />
        </h1>
        {(s.sub || s.ctas?.length) && (
          <div className={`mt-7 flex flex-col gap-8 [animation:line-in_800ms_var(--ease-out)_both] md:mt-9 ${center ? "items-center" : "md:flex-row md:items-center md:gap-10"}`} style={{ animationDelay: `${160 + s.heading.split(" ").length * 75 + 260}ms` }}>
            {s.sub && <p className="t-lead max-w-md !text-white/80">{s.sub}</p>}
            {s.ctas && s.ctas.length > 0 && (
              <div className="pointer-events-auto flex flex-wrap gap-3">
                {s.ctas.map((c) => (
                  <CtaButton key={c.href + c.label} cta={c} onMedia />
                ))}
              </div>
            )}
          </div>
        )}
      </div>
      {/* Reserved above the scrims for the hero video control (portalled in by HeroVideo): the section is the positioning context. */}
      <div id="hero-controls" className="pointer-events-none absolute inset-0 z-10" />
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
          <Link href={s.cta.href} className="link mt-12 text-row">
            {s.cta.label} <IconChevron size={18} />
          </Link>
        )}
      </Reveal>
    </section>
  );
}

async function Statement({ s }: { s: StatementSection }) {
  // A link into a range with nothing public in it (for example its only product is private) goes to the shop instead of an empty page.
  const open = new Set(await getPublicCollectionHandles());
  const links = s.links?.map((l) => { const m = /^\/collections\/([^/?#]+)/.exec(l.href); return m && !open.has(m[1]) ? { ...l, href: "/shop" } : l; });
  return (
    <section className="section-y wrap">
      {s.eyebrow && <p className="t-label mb-6">{s.eyebrow}</p>}
      <p className="t-display scroll-flow max-w-[26ch] text-white"><ScrollWords text={s.text} flow /></p>
      {links && links.length > 0 && (
        <ul className="mt-12 grid border-t border-line md:mt-16 md:grid-cols-3 md:gap-x-12 md:border-t-0">
          {links.map((l) => (
            <li key={l.href} className="border-b border-line md:border-t md:border-b-0">
              <Link href={l.href} className="group flex min-h-[64px] items-center justify-between gap-4 py-5 md:py-7">
                <span className="t-sub text-white">{l.label}</span>
                <span className="text-white/56 transition-transform duration-[var(--dur-ui)] ease-[var(--ease-out)] group-hover:translate-x-1"><IconChevron size={18} /></span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {s.cta && (
        <Reveal>
          <Link href={s.cta.href} className="link mt-10 text-row">
            {s.cta.label} <IconChevron size={18} />
          </Link>
        </Reveal>
      )}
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
          {s.eyebrow && <p className="mb-4 text-ui font-medium text-white/80">{s.eyebrow}</p>}
          <h2 className="t-display max-w-[14ch] text-white"><ScrollWords text={s.heading} /></h2>
          {body && <p className="t-lead mt-5 max-w-md !text-white/80">{body}</p>}
          {s.cta && <div className="mt-8"><CtaButton cta={s.cta} onMedia /></div>}
        </div>
      </section>
    );
  }

  const reverse = layout === "split-reverse";
  // A feature never repeats a photograph the page already shows: it needs its own slot asset, or a second view of the product.
  const hasPicture = Boolean(s.media && (await getMedia(s.media))) || (product?.images.length ?? 0) > 1;
  if (!hasPicture && s.product) return null; // no second photograph yet: the Bestsellers rail already shows this piece
  if (!hasPicture) {
    return (
      <section className="wrap section-y">
        {s.eyebrow && <p className="t-label mb-5">{s.eyebrow}</p>}
        <h2 className="t-display max-w-[16ch] text-white"><ScrollWords text={s.heading} /></h2>
        {body && <p className="t-lead mt-6 max-w-md">{body}</p>}
        {s.cta && <div className="mt-8"><CtaButton cta={s.cta} /></div>}
      </section>
    );
  }
  return (
    <section className="grid bg-black md:grid-cols-2 md:items-center">
      <div className={`frame-open relative aspect-square overflow-hidden bg-obsidian ${reverse ? "md:order-2" : ""}`}>
        <div className="image-drift absolute inset-0"><Media slot={s.media} fallbackSrc={product ? galleryOrder(product.images)[1]?.url : undefined} alt={product?.title ?? s.heading} sizes="(min-width:768px) 50vw, 100vw" /></div>
      </div>
      <div className="flex items-center px-[var(--pad)] py-16 md:py-24">
        <Reveal className={`w-full max-w-[34rem] ${reverse ? "md:mr-auto" : "md:ml-0"}`}>
          {s.eyebrow && <p className="t-label mb-5">{s.eyebrow}</p>}
          <h2 className="t-display text-white"><ScrollWords text={s.heading} /></h2>
          {body && <p className="t-lead mt-6 max-w-md">{body}</p>}
          {product && <p className="tabular mt-6 text-row text-white">{formatMoney(product.priceRange.min)}</p>}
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
    <section className="wrap section-pt">
      <ProductRail
        products={data.products.slice(0, s.limit ?? 8)}
        header={
          <Reveal>
            {s.eyebrow && <p className="t-label mb-3">{s.eyebrow}</p>}
            <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1">
              <h2 className="t-display text-white"><ScrollWords text={s.heading} /></h2>
              {s.cta && (
                <Link href={s.cta.href} className="link -my-3 inline-flex min-h-11 items-center text-ui">
                  {s.cta.label} <IconChevron size={16} />
                </Link>
              )}
            </div>
          </Reveal>
        }
      />
    </section>
  );
}

async function Collections({ s }: { s: CollectionsSection }) {
  const all = await Promise.all(
    s.items.map(async (i) => {
      const c = await getCollection(i.handle);
      return { ...i, count: c?.products.length ?? 0, fallback: c?.products[0] ? cardImage(c.products[0].images)?.url ?? null : null };
    }),
  );
  // A tile for a range with nothing public in it (for example its only product is private) is left out rather than linking to an empty page.
  const rows = all.filter((r) => r.count > 0);
  const head = (
    <Reveal className="mb-[var(--space-head)]">
      {s.heading && <h2 className="t-display text-white"><ScrollWords text={s.heading} /></h2>}
      {s.sub && <p className="t-lead mt-3 max-w-xl">{s.sub}</p>}
    </Reveal>
  );

  return (
    <section className={s.layout === "index" ? "wrap section-pt" : "wrap section-pt"}>
      {head}
      <CollectionTiles rows={rows} variant={s.layout === "index" ? "index" : "editorial"} />
    </section>
  );
}

function Values({ s }: { s: ValuesSection }) {
  return (
    <section className="wrap section-y">
      <ul className="grid grid-cols-2 gap-x-6 gap-y-10 border-t border-line pt-10 lg:grid-cols-4">
        {s.items.map((v) => (
          <li key={v.title}>
            <h3 className="text-ui font-medium text-white">{v.title}</h3>
            <p className="mt-1.5 max-w-[16rem] text-meta leading-snug text-silver">{v.text}</p>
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

/** Occasion tiles. Coming-soon tiles link to the Ramadan reserve page and never imply stock. */
async function Occasions({ s }: { s: OccasionsSection }) {
  const rows = await Promise.all(
    s.items.map(async (i) => {
      const data = i.soon ? null : await getCollection(i.handle);
      const visible = occasionVisible(i, data?.products ?? [], s.showComingSoon);
      return { ...i, visible, count: data?.products.length ?? 0, fallback: data?.products[0] ? cardImage(data.products[0].images)?.url ?? null : null, href: i.href ?? `/collections/${i.handle}` };
    }),
  );
  const live = rows.filter((r) => r.visible && !r.soon);
  const soon = rows.filter((r) => r.visible && r.soon);
  if (!live.length && !soon.length) return null;
  return (
    <section className="wrap section-y">
      <Reveal className="mb-[var(--space-head)]">
        {s.heading && <h2 className="t-display text-white"><ScrollWords text={s.heading} /></h2>}
        {s.sub && <p className="t-lead mt-3 max-w-xl">{s.sub}</p>}
      </Reveal>
      {live.length > 0 && <CollectionTiles rows={live} variant="grid" />}
      {soon.map((c) => (
        <Link key={c.handle} href={c.href} className="link mt-8 flex justify-between border-t border-line pt-5 text-row">
          <span>{c.title}<span className="ml-3 font-normal text-ash">Coming soon</span></span>
          <IconArrow size={20} />
        </Link>
      ))}
    </section>
  );
}

const Stars = ({ n }: { n: number }) => (
  <span className="flex gap-0.5 text-gold" role="img" aria-label={`${n} out of 5`}>
    {Array.from({ length: 5 }, (_, i) => <IconStar key={i} size={15} className={i < Math.round(n) ? "" : "opacity-25"} />)}
  </span>
);

/**
 * Social proof. The headline number is the Judge.me aggregate from site.json. Individual reviews appear ONLY from an
 * imported Judge.me export (data/reviews.json) and are shown verbatim — nothing is written or edited here.
 */
async function Reviews({ s }: { s: ReviewsSection }) {
  const all = await loadReviews();
  if (!all.length) return null; // no unsupported ratings: the band appears only once genuine reviews are imported
  const agg = summarise(all, site.reviews);
  const list = [...all].sort((a, b) => b.photos.length - a.photos.length || b.rating - a.rating).slice(0, s.limit ?? 6);
  return (
    <section className="border-t border-line">
      <div className={`wrap pt-[clamp(4rem,9vw,8rem)] ${list.length ? "pb-[clamp(4rem,9vw,8rem)]" : "pb-[clamp(2rem,5vw,3.5rem)]"}`}>
        <Reveal className="grid gap-6 md:grid-cols-[1fr_auto] md:items-end">
          <div>
            {s.heading && <h2 className="t-display text-white"><ScrollWords text={s.heading} /></h2>}
            <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
              <span className="tabular text-[clamp(2.5rem,6vw,4rem)] font-bold leading-none tracking-[-0.04em] text-white">{agg.average.toFixed(1)}</span>
              <div>
                <Stars n={agg.average} />
                <p className="t-small mt-1.5">{agg.count} customer {agg.count === 1 ? "review" : "reviews"} · <a href="/reviews" className="underline-offset-4 hover:underline">Read them all</a></p>
              </div>
            </div>
          </div>
        </Reveal>
        {list.length > 0 && (
          <ul className="mt-12 grid gap-x-10 gap-y-12 border-t border-line pt-10 md:grid-cols-2 lg:grid-cols-3">
            {list.map((r) => (
              <li key={r.id} className="flex flex-col">
                {r.photos[0] && (
                  <div className="relative mb-5 aspect-square w-full overflow-hidden bg-obsidian">
                    <SmartImage src={r.photos[0]} alt={`Photo from ${r.name}'s review`} fill sizes="(min-width:1024px) 30vw, 100vw" className="object-cover" />
                  </div>
                )}
                <Stars n={r.rating} />
                {r.title && <h3 className="mt-3 text-ui font-medium text-white">{r.title}</h3>}
                <p className="t-body mt-2 !text-white/80">{r.body}</p>
                <p className="t-small mt-4">{r.name}{r.verified ? " · Verified purchase" : ""}</p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

/** Compact, factual reassurance. Items tagged `needs: checkout` appear only when payments are genuinely live. */
function Trust({ s }: { s: TrustSection }) {
  const checkoutLive = checkoutIsLive();
  const items = s.items.filter((i) => i.needs !== "checkout" || checkoutLive);
  return (
    <section className="bg-heritage-ivory text-heritage-obsidian">
      <div className="wrap py-14 md:py-20">
        <ul className="border-t border-heritage-obsidian/20 sm:grid sm:grid-cols-[repeat(auto-fit,minmax(13rem,1fr))] sm:gap-x-8 sm:pt-8">
          {items.map((v) => {
            const inner = (
              <>
                <h3 className="text-ui font-medium">{v.title}</h3>
                <p className="mt-1 text-meta leading-snug text-heritage-stone">{v.text}</p>
              </>
            );
            return (
              <li key={v.title} className="border-b border-heritage-obsidian/20 py-5 last:border-b-0 sm:border-0 sm:py-0">
                {v.href ? <Link href={v.href} className="block transition-opacity hover:opacity-70">{inner}</Link> : inner}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

/** Winter Collection feature: shown only once the founder has made the campaign public. Real concept imagery, no price, no claim beyond what the page states. */
async function WinterFeature() {
  const { loadCampaign } = await import("@/lib/campaign-config");
  const c = await loadCampaign("winter-drop");
  if (!c || !c.public) return null;
  const black = c.images.find((i) => i.colour === "Black" && i.view === "front") ?? c.images[0];
  const SW: Record<string, string> = { Black: "#0b0b0c", "Charcoal grey": "#8b9096", Navy: "#1d3a70" };
  return (
    <section aria-labelledby="winter-h" className="border-t border-line">
      <div className="wrap grid items-center gap-8 py-[var(--space-section)] md:grid-cols-2 md:gap-16">
        {black && <Link href="/winter-drop" className="relative block aspect-[4/5] max-h-[70svh] w-full overflow-hidden bg-[#0a0a0a] md:max-h-none"><Image src={black.src} alt={black.alt} fill sizes="(min-width:768px) 560px, 100vw" className="object-cover transition-transform duration-700 hover:scale-[1.02]" /><span className="absolute bottom-3 left-3 rounded-full bg-black/60 px-3 py-1 text-fine text-silver backdrop-blur">Concept imagery</span></Link>}
        <div>
          <p className="t-label mb-4 text-gold">The Winter Collection</p>
          <h2 id="winter-h" className="t-display max-w-[14ch] text-white">Introducing the Winter Collection</h2>
          <p className="t-lead mt-5 max-w-md">Discover our upcoming Moroccan djellabas in Black, Grey and Navy.</p>
          <div className="mt-7 flex gap-3" aria-label="Colours">{(c.colours ?? []).map((n) => <Link key={n} href={`/winter-drop?colour=${encodeURIComponent(n)}`} aria-label={n === "Charcoal grey" ? "Grey" : n} className="h-10 w-10 rounded-full border border-line-strong" style={{ background: SW[n] ?? "#444" }} />)}</div>
          <Link href="/winter-drop" className="press mt-8 inline-flex min-h-12 items-center rounded-full bg-white px-8 text-ui font-medium text-black">Explore the collection</Link>
        </div>
      </div>
    </section>
  );
}

async function Community() {
  const { newsletter } = await getConfig();
  if (!newsletter.enabled) return null;
  return <CommunityBlock view={resolveSignup(newsletter, issuanceReady())} source="home" />;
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
    case "occasions": return <Occasions s={section} />;
    case "reviews": return <Reviews s={section} />;
    case "trust": return <Trust s={section} />;
    case "community": return <Community />;
    case "winter": return <Suspense fallback={null}><WinterFeature /></Suspense>;   // reads the campaign settings (database), so it must stream
    case "closing": return <Closing s={section} />;
  }
}
