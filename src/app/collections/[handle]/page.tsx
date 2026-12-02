import type { Metadata } from "next";
import Link from "next/link";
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
  const { handle } = await params;
  const [data, all] = await Promise.all([getCollection(handle), getCollections()]);
  if (!data) notFound();
  const siblings = all.filter((c) => c.handle !== "bestsellers");

  return (
    <div className="mx-auto max-w-[1400px] px-5 pb-8 pt-28 lg:px-10 lg:pt-36">
      <p className="kicker">Collection</p>
      <h1 className="display mt-4 text-[clamp(3rem,8vw,6.5rem)]">{data.collection.title}</h1>
      {data.collection.description && (
        <p className="mt-5 max-w-lg text-base leading-relaxed text-silver sm:text-lg">{data.collection.description}</p>
      )}

      <div className="no-scrollbar -mx-5 mt-10 flex gap-2 overflow-x-auto px-5 lg:mx-0 lg:px-0">
        <Link href="/shop" className="shrink-0 rounded-full bg-charcoal px-5 py-2.5 text-[13.5px] font-medium text-silver ring-hair transition-colors hover:text-snow">
          All
        </Link>
        {siblings.map((c) => (
          <Link
            key={c.handle}
            href={`/collections/${c.handle}`}
            aria-current={c.handle === data.collection.handle ? "page" : undefined}
            className={`shrink-0 rounded-full px-5 py-2.5 text-[13.5px] font-medium transition-colors ${
              c.handle === data.collection.handle ? "bg-snow text-black" : "bg-charcoal text-silver ring-hair hover:text-snow"
            }`}
          >
            {c.title}
          </Link>
        ))}
      </div>

      <div className="mt-12">
        {data.products.length ? (
          <ProductGrid products={data.products} lead />
        ) : (
          <p className="rounded-[2rem] bg-charcoal p-10 text-silver ring-hair">Nothing here yet — new pieces are on their way.</p>
        )}
      </div>
    </div>
  );
}
