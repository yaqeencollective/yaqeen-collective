import { futureFeaturesPublic } from "@/lib/launch-flags";
import { isUpcomingProduct } from "@/lib/availability";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { getProducts } from "@/lib/commerce";
import { ProductGrid } from "@/components/product-card";
import { searchProducts } from "@/lib/search";
import { priceLabel } from "@/lib/card";
import { productAvailability } from "@/lib/availability";
import { IconSearch } from "@/components/ui/icons";

export const metadata: Metadata = { title: "Search", robots: { index: false } };

async function Results({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = "" } = await searchParams;
  const query = q.trim().slice(0, 80);
  const products = (await getProducts()).filter((p) => futureFeaturesPublic() || !isUpcomingProduct(p));
  const entries = products.map((p) => ({
    handle: p.handle, title: p.title, subtitle: p.subtitle, type: p.type, tags: p.tags ?? [],
    summary: p.summary, price: priceLabel(p), available: productAvailability(p).canPurchase,
  }));
  const hits = searchProducts(entries, query, 48);
  const byHandle = new Map(products.map((p) => [p.handle, p]));
  const found = hits.map((h) => byHandle.get(h.handle)!).filter(Boolean);

  return (
    <>
      <h1 className="sr-only">Search</h1>
      <form action="/search" role="search" className="flex items-center gap-3 border-b border-line-strong pb-4">
        <IconSearch size={22} className="shrink-0 text-ash" />
        <input
          name="q"
          defaultValue={query}
          type="search"
          autoComplete="off"
          placeholder="Search"
          aria-label="Search products"
          className="min-h-11 min-w-0 flex-1 bg-transparent text-[1.5rem] font-medium tracking-[-0.025em] text-white placeholder:text-ash focus:outline-none focus-visible:outline-none md:text-[2rem] [&::-webkit-search-cancel-button]:hidden"
        />
      </form>
      <div className="mt-10 md:mt-14">
        {!query ? (
          <p className="t-lead">Search for a product, colour or category.</p>
        ) : found.length === 0 ? (
          <div>
            <p className="t-lead">No results for &ldquo;{query}&rdquo;.</p>
            <Link href="/shop" className="link mt-6 text-row">Browse the shop</Link>
          </div>
        ) : (
          <>
            <p className="t-label mb-8">{found.length} result{found.length === 1 ? "" : "s"} for &ldquo;{query}&rdquo;</p>
            <ProductGrid products={found} />
          </>
        )}
      </div>
    </>
  );
}

export default function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  return (
    <div className="wrap top-pad pb-8">
      <Suspense>
        <Results searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
