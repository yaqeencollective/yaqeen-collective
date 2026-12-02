import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCollection, getCollections } from "@/lib/commerce";
import { ProductGrid } from "@/components/product-card";

export async function generateStaticParams() {
  return (await getCollections()).map((c) => ({ handle: c.handle }));
}

export async function generateMetadata({ params }: PageProps<"/collections/[handle]">): Promise<Metadata> {
  const data = await getCollection((await params).handle);
  if (!data) return {};
  return {
    title: data.collection.title,
    description: data.collection.description ?? `${data.collection.title} from Yaqeen Collective.`,
    alternates: { canonical: `/collections/${data.collection.handle}` },
  };
}

export default async function CollectionPage({ params }: PageProps<"/collections/[handle]">) {
  const data = await getCollection((await params).handle);
  if (!data) notFound();

  return (
    <div className="mx-auto max-w-7xl px-6 pb-28 pt-14 lg:px-10">
      <div className="mb-14">
        <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-zinc-400">Collection</p>
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl lg:text-6xl">
          {data.collection.title}
        </h1>
        {data.collection.description && (
          <p className="mt-5 max-w-xl text-base font-light leading-relaxed text-zinc-500">
            {data.collection.description}
          </p>
        )}
      </div>

      {data.products.length ? (
        <>
          <p className="mb-8 text-sm text-zinc-400">{data.products.length} products</p>
          <ProductGrid products={data.products} />
        </>
      ) : (
        <p className="text-zinc-400">Nothing here yet — check back soon.</p>
      )}
    </div>
  );
}
