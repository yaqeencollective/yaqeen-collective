import Link from "next/link";
import { getCollection, getCollections } from "@/lib/commerce";
import { ProductGrid } from "@/components/product-card";
import site from "../../data/site.json";

type Collection = Awaited<ReturnType<typeof getCollections>>[number];

function ArrowRight() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 12h14M12 5l7 7-7 7" />
    </svg>
  );
}

const collectionGradients = [
  "from-zinc-900 to-zinc-800",
  "from-stone-900 to-zinc-900",
  "from-slate-900 to-slate-800",
  "from-neutral-900 to-zinc-900",
  "from-zinc-800 to-stone-900",
  "from-stone-800 to-neutral-900",
];

function CollectionCard({ collection, index }: { collection: Collection; index: number }) {
  const gradient = collectionGradients[index % collectionGradients.length];
  return (
    <Link
      href={`/collections/${collection.handle}`}
      className={`group relative flex aspect-[4/3] flex-col justify-end overflow-hidden rounded-3xl bg-gradient-to-br ${gradient} p-8`}
    >
      {/* Subtle gold shimmer top-right */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_75%_15%,rgba(201,168,76,0.18),transparent_55%)]" />
      <div className="relative">
        <h3 className="text-xl font-bold text-white">{collection.title}</h3>
        {collection.description && (
          <p className="mt-1.5 line-clamp-2 text-sm font-light text-white/50">{collection.description}</p>
        )}
        <div className="mt-4 flex translate-y-1 items-center gap-1.5 text-sm font-medium text-gold opacity-0 transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100">
          Shop now <ArrowRight />
        </div>
      </div>
    </Link>
  );
}

export default async function Home() {
  const [bestsellers, collections] = await Promise.all([
    getCollection("bestsellers"),
    getCollections(),
  ]);
  const featured = collections.filter((c) => c.handle !== "bestsellers");

  return (
    <>
      {/* Hero — full-screen, pulls up behind fixed nav */}
      <section className="-mt-16 relative flex min-h-screen flex-col justify-end overflow-hidden bg-black">
        <video
          className="absolute inset-0 h-full w-full object-cover opacity-55"
          src={site.brand.heroVideo}
          autoPlay
          muted
          loop
          playsInline
          aria-hidden="true"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-black/20 to-black/70" />
        <div className="relative z-10 w-full max-w-7xl mx-auto px-6 pb-20 lg:px-10">
          <p className="mb-5 text-xs font-semibold uppercase tracking-widest text-gold">
            British Muslim Lifestyle
          </p>
          <h1 className="text-5xl font-black leading-none tracking-tight text-white sm:text-6xl lg:text-7xl xl:text-[5.5rem]">
            {site.brand.heroHeading}
          </h1>
          <p className="mt-6 max-w-sm text-base font-light text-white/65 sm:text-lg">
            {site.brand.heroSub}
          </p>
          <div className="mt-10 flex flex-wrap gap-4">
            <Link
              href="/collections/bestsellers"
              className="rounded-full bg-gold px-8 py-3.5 text-sm font-semibold text-black transition-colors hover:bg-gold-dark"
            >
              Shop bestsellers
            </Link>
            <Link
              href="/pages/about"
              className="rounded-full border border-white/25 px-8 py-3.5 text-sm font-medium text-white transition-colors hover:bg-white/10"
            >
              Our story
            </Link>
          </div>
        </div>
      </section>

      {/* Trust strip */}
      <section className="bg-white border-b border-zinc-100">
        <div className="mx-auto max-w-7xl grid grid-cols-2 divide-x divide-zinc-100 sm:grid-cols-4">
          <div className="flex flex-col items-center gap-1 px-6 py-6 text-center">
            <span className="text-sm font-semibold text-gold">★ {site.reviews.average}</span>
            <span className="text-sm font-medium text-zinc-900">Rated excellent</span>
            <span className="text-xs text-zinc-400">{site.reviews.count} reviews</span>
          </div>
          <div className="flex flex-col items-center gap-1 px-6 py-6 text-center">
            <span className="text-sm font-semibold text-zinc-900">Free UK delivery</span>
            <span className="text-xs text-zinc-400">On orders over £{site.shipping.freeThresholdGBP}</span>
          </div>
          <div className="flex flex-col items-center gap-1 px-6 py-6 text-center">
            <span className="text-sm font-semibold text-zinc-900">14-day returns</span>
            <span className="text-xs text-zinc-400">Hassle-free</span>
          </div>
          <div className="flex flex-col items-center gap-1 px-6 py-6 text-center">
            <span className="text-sm font-semibold text-zinc-900">Ships worldwide</span>
            <span className="text-xs text-zinc-400">UK, EU, US, AU</span>
          </div>
        </div>
      </section>

      {/* Bestsellers */}
      {bestsellers && bestsellers.products.length > 0 && (
        <section className="mx-auto max-w-7xl px-6 pt-24 pb-0 lg:px-10">
          <div className="mb-10 flex items-end justify-between gap-4">
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-zinc-400">Most loved</p>
              <h2 className="text-3xl font-bold tracking-tight">Bestsellers</h2>
            </div>
            <Link href="/shop" className="shrink-0 text-sm font-medium text-zinc-500 transition-colors hover:text-gold">
              View all →
            </Link>
          </div>
          <ProductGrid products={bestsellers.products.slice(0, 4)} />
        </section>
      )}

      {/* Collections grid */}
      {featured.length > 0 && (
        <section className="mx-auto max-w-7xl px-6 pt-24 lg:px-10">
          <div className="mb-10">
            <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-zinc-400">Explore</p>
            <h2 className="text-3xl font-bold tracking-tight">Shop by collection</h2>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((c, i) => (
              <CollectionCard key={c.handle} collection={c} index={i} />
            ))}
          </div>
        </section>
      )}

      {/* Brand story */}
      <section className="mx-auto max-w-2xl px-6 py-16 text-center lg:px-10">
        <p className="mb-6 text-xs font-semibold uppercase tracking-widest text-gold">Our purpose</p>
        <blockquote className="font-serif text-2xl font-light leading-relaxed italic text-zinc-900 sm:text-3xl">
          &ldquo;{site.brand.about[0]}&rdquo;
        </blockquote>
        <p className="mt-6 text-sm font-light leading-relaxed text-zinc-500">{site.brand.about[1]}</p>
        <Link
          href="/pages/about"
          className="mt-10 inline-flex items-center gap-2 text-sm font-medium text-zinc-900 underline underline-offset-4 transition-colors hover:text-gold"
        >
          Read our story <ArrowRight />
        </Link>
      </section>
    </>
  );
}
