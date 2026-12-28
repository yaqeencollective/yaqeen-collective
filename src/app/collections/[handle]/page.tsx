import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getCollection, getCollections } from "@/lib/commerce";
import { toCard } from "@/lib/card";
import { ShopBrowser } from "@/components/shop-browser";
import { CollectionView } from "@/components/collection-view";
import { breadcrumbJsonLd, collectionDescription, collectionJsonLd, jsonLd } from "@/lib/seo";

export async function generateStaticParams() {
  // Cache Components needs at least one param; an empty catalogue (a fresh staging database) falls back to a handle that renders the normal not-found page.
  const all = (await getCollections()).map((c) => ({ handle: c.handle }));
  return all.length ? all : [{ handle: "all" }];
}

export async function generateMetadata({ params }: PageProps<"/collections/[handle]">): Promise<Metadata> {
  const data = await getCollection((await params).handle);
  if (!data) return {};
  const description = collectionDescription(data.collection, data.products);
  const lead = data.products[0]?.images[0];
  return {
    title: data.collection.title,
    description,
    alternates: { canonical: `/collections/${data.collection.handle}` },
    openGraph: { title: data.collection.title, description, url: `/collections/${data.collection.handle}`, type: "website", images: lead ? [{ url: lead.url, width: lead.width, height: lead.height, alt: lead.alt }] : undefined },
  };
}

export default async function CollectionPage({ params }: PageProps<"/collections/[handle]">) {
  const { handle } = await params;
  const data = await getCollection(handle);
  if (!data) notFound();

  return (
    <div className="wrap top-pad pb-8">
      {[
        collectionJsonLd(data.collection, collectionDescription(data.collection, data.products), data.products),
        breadcrumbJsonLd([{ name: "Home", path: "/" }, { name: "Shop", path: "/shop" }, { name: data.collection.title, path: `/collections/${data.collection.handle}` }]),
      ].map((d, i) => <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(d) }} />)}
      <nav aria-label="Breadcrumb" className="-mt-3 mb-1 flex items-center gap-2 text-meta text-ash">
        <Link href="/shop" className="inline-flex min-h-11 items-center transition-colors hover:text-white">Shop</Link>
        <span aria-hidden>/</span>
        <span className="text-silver">{data.collection.title}</span>
      </nav>
      <h1 className="t-display">{data.collection.title}</h1>
      {data.collection.description && <p className="t-lead mt-5 max-w-xl">{data.collection.description}</p>}

      <div className="mt-8 md:mt-10">
        <CollectionView handle={data.collection.handle} />
        {data.products.length ? <ShopBrowser groups={[{ id: data.collection.handle, label: data.collection.title, cards: data.products.map(toCard) }]} showTabs={false} featureFirst /> : <p className="t-lead">Nothing here yet. New pieces are on their way.</p>}
      </div>
    </div>
  );
}
