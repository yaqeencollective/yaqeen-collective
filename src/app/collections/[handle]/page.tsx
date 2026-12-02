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
    <div className="mx-auto max-w-7xl px-6 pt-16 pb-24 lg:px-10">
      {/* Large Cormorant heading */}
      <h1 className="font-serif text-5xl font-semibold leading-tight sm:text-6xl lg:text-7xl">
        {data.collection.title}
      </h1>
      {data.collection.description && (
        <p className="mt-5 max-w-xl font-light text-stone">{data.collection.description}</p>
      )}
      <div className="mt-14">
        {data.products.length ? (
          <ProductGrid products={data.products} />
        ) : (
          <p className="font-light text-stone">Nothing here yet.</p>
        )}
      </div>
    </div>
  );
}
