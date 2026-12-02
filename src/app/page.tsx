import Link from "next/link";
import { getCollection, getCollections } from "@/lib/commerce";
import { ProductGrid } from "@/components/product-card";
import { SectionHeading } from "@/components/section-heading";
import site from "../../data/site.json";

const collectionBg = [
  "bg-[#1a1816]",
  "bg-emerald",
  "bg-[#1e1510]",
  "bg-[#101a16]",
  "bg-[#180e0a]",
  "bg-charcoal",
];

export default async function Home() {
  const [bestsellers, collections] = await Promise.all([
    getCollection("bestsellers"),
    getCollections(),
  ]);
  const featured = collections.filter((c) => c.handle !== "bestsellers");

  return (
    <>
      {/* Hero — full-width, huge Cormorant heading */}
      <section className="relative isolate flex min-h-screen items-end overflow-hidden bg-charcoal text-ivory">
        <video
          className="absolute inset-0 -z-10 h-full w-full object-cover opacity-50"
          src={site.brand.heroVideo}
          autoPlay
          muted
          loop
          playsInline
          aria-hidden="true"
        />
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />
        <div className="w-full px-6 pb-24 lg:px-20">
          <p className="mb-6 text-xs font-light uppercase tracking-[0.3em] text-ivory/50">
            British Muslim Lifestyle
          </p>
          <h1 className="font-serif text-[clamp(3.5rem,10vw,8rem)] font-semibold leading-none tracking-tight">
            {site.brand.heroHeading}
          </h1>
          <p className="mt-6 max-w-md text-base font-light text-ivory/70 sm:text-lg">
            {site.brand.heroSub}
          </p>
          <Link
            href="/collections/bestsellers"
            className="mt-10 inline-block bg-gold px-9 py-4 text-sm font-medium text-ink transition-colors hover:bg-gold-dark"
          >
            Shop bestsellers
          </Link>
        </div>
      </section>

      {/* Trust strip */}
      <section className="bg-parchment">
        <div className="mx-auto grid max-w-7xl grid-cols-2 px-6 py-5 text-center text-sm sm:grid-cols-4 lg:px-10">
          <div className="flex flex-col items-center gap-1 px-4 py-2">
            <span className="text-gold">★ {site.reviews.average}</span>
            <span className="text-xs text-stone">{site.reviews.count} reviews</span>
          </div>
          <div className="flex flex-col items-center gap-1 px-4 py-2">
            <span className="font-medium">Free UK delivery</span>
            <span className="text-xs text-stone">orders over £{site.shipping.freeThresholdGBP}</span>
          </div>
          <div className="flex flex-col items-center gap-1 px-4 py-2">
            <span className="font-medium">14-day returns</span>
            <span className="text-xs text-stone">hassle-free</span>
          </div>
          <div className="flex flex-col items-center gap-1 px-4 py-2">
            <span className="font-medium">Ships worldwide</span>
            <span className="text-xs text-stone">UK, EU, US, AU</span>
          </div>
        </div>
      </section>

      {/* Bestsellers */}
      {bestsellers && (
        <section className="mx-auto max-w-7xl px-6 pt-28 lg:px-10">
          <SectionHeading
            kicker="Most loved"
            heading="Bestsellers"
            cta={{ label: "Shop all →", href: "/shop" }}
          />
          <ProductGrid products={bestsellers.products} />
        </section>
      )}

      {/* Collections — editorial dark cards */}
      <section className="mx-auto max-w-7xl px-6 pt-32 lg:px-10">
        <SectionHeading kicker="Explore" heading="Shop by collection" />
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {featured.map((c, i) => (
            <li key={c.handle}>
              <Link
                href={`/collections/${c.handle}`}
                className={`group relative flex aspect-[4/3] flex-col justify-end overflow-hidden ${collectionBg[i % collectionBg.length]}`}
              >
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent transition-opacity duration-500 group-hover:from-black/80" />
                <div className="relative px-8 pb-8">
                  <h3 className="font-serif text-3xl font-semibold leading-tight text-ivory">
                    {c.title}
                  </h3>
                  {c.description && (
                    <p className="mt-2 line-clamp-1 text-sm font-light text-ivory/60">
                      {c.description}
                    </p>
                  )}
                  <span className="mt-4 inline-block text-xs font-medium uppercase tracking-widest text-gold opacity-0 transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100 translate-y-2">
                    Explore →
                  </span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* Brand manifesto */}
      <section className="mx-auto max-w-3xl px-6 py-32 text-center lg:px-10">
        <p className="mb-8 text-xs font-light uppercase tracking-[0.3em] text-stone">
          Our purpose
        </p>
        <blockquote className="font-serif text-3xl font-light leading-relaxed sm:text-4xl">
          {site.brand.about[0]}
        </blockquote>
        <p className="mt-8 font-light text-stone">{site.brand.about[1]}</p>
        <Link
          href="/pages/about"
          className="mt-12 inline-block text-sm font-light underline underline-offset-4 transition-colors hover:text-gold"
        >
          Our story
        </Link>
      </section>
    </>
  );
}
