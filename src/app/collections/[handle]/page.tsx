import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getCollection, getCollections } from "@/lib/commerce";
import { toCard } from "@/lib/card";
import { ShopBrowser } from "@/components/shop-browser";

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
  const siblings = all.filter((c) => c.handle !== "bestsellers" && (!c.occasion || c.handle === handle));

  return (
    <div className="wrap top-pad pb-8">
      <h1 className="t-display">{data.collection.title}</h1>
      {data.collection.description && <p className="t-lead mt-5 max-w-xl">{data.collection.description}</p>}

      <div className="no-scrollbar -mx-[var(--pad)] mt-8 flex gap-2 overflow-x-auto px-[var(--pad)] md:mt-10">
        {[{ handle: "", title: "All" }, ...siblings].map((c) => {
          const on = c.handle === data.collection.handle;
          return (
            <Link
              key={c.handle}
              href={c.handle ? `/collections/${c.handle}` : "/shop"}
              aria-current={on ? "page" : undefined}
              className={`shrink-0 rounded-full border px-4 py-2 text-[13.5px] font-medium transition-[background-color,color,border-color] duration-[var(--dur-hover)] ${
                on ? "border-white bg-white text-black" : "border-line-strong text-white/80 hover:border-white hover:text-white"
              }`}
            >
              {c.title}
            </Link>
          );
        })}
      </div>

      <div className="mt-8 md:mt-10">
        {data.products.length ? <ShopBrowser groups={[{ id: data.collection.handle, label: data.collection.title, cards: data.products.map(toCard) }]} showTabs={false} /> : <p className="t-lead">Nothing here yet. New pieces are on their way.</p>}
      </div>
    </div>
  );
}
