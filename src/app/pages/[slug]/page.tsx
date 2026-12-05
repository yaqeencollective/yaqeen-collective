import { resolveDeep } from "@/lib/settings";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { btn } from "@/components/ui/button";
import { IconPlus } from "@/components/ui/icons";
import { SmartImage } from "@/components/ui/smart-image";
import { Mark } from "@/components/logo";
import { Reveal } from "@/components/ui/reveal";
import { ProductRail } from "@/components/product-card";
import { getCollection } from "@/lib/commerce";
import site from "../../../../data/site.json";

type Section = { h?: string; p: string[] };
type ContentPage = { title: string; kicker: string; description: string; sections: Section[]; faq?: boolean };

const pages: Record<string, ContentPage> = {
  about: {
    title: "Our story.",
    kicker: "About",
    description: site.brand.about[0],
    sections: [],
  },
  faq: { title: "Questions, answered.", kicker: "FAQ", description: "Answers on delivery, returns, restocks and orders.", sections: [], faq: true },
  contact: {
    title: "Get in touch.",
    kicker: "Contact",
    description: "Get in touch with Yaqeen Collective.",
    sections: [
      { p: ["We're here to help. If you have any questions about our products, your order or anything else, please get in touch."] },
      { h: "Email", p: [site.brand.supportEmail, `We aim to respond within ${site.brand.responseTime}.`] },
      { h: "For order enquiries, please include", p: ["Your full name", "Your order number", "Clear details of your query"] },
      { h: "Hours", p: [site.brand.supportHours] },
      { p: ["May Allah place barakah in your purchase."] },
    ],
  },
  shipping: { title: "Shipping.", kicker: site.policies.shipping.title, description: "Delivery times, costs and free UK delivery.", sections: site.policies.shipping.sections },
  returns: { title: "Returns.", kicker: site.policies.returns.title, description: "Our 14-day returns and refunds policy.", sections: site.policies.returns.sections },
};

/** The three words from the original brand copy: "chosen around quality, modesty and purpose". */
const PILLARS = [
  { t: "Quality", href: "/collections/signature-shemaghs" },
  { t: "Modesty", href: "/collections/saudi-thobes" },
  { t: "Purpose", href: "/shop" },
];

export function generateStaticParams() {
  return Object.keys(pages).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/pages/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const page = pages[slug] && resolveDeep(pages[slug]);
  return page ? { title: page.kicker === "About" ? "About us" : page.title.replace(/\.$/, ""), description: page.description, alternates: { canonical: `/pages/${slug}` } } : {};
}

export default async function ContentPageView({ params }: PageProps<"/pages/[slug]">) {
  const { slug } = await params;
  const page = pages[slug] && resolveDeep(pages[slug]);
  if (!page) notFound();

  if (slug === "about") return <About />;

  return (
    <article className="wrap top-pad pb-8">
      <h1 className="t-display max-w-[16ch]">{page.title}</h1>

      {page.sections.length > 0 && (
        <div className="mt-12 max-w-2xl divide-y divide-line border-y border-line">
          {page.sections.map((s, i) => (
            <section key={i} className="py-8">
              {s.h && <h2 className="t-sub">{s.h}</h2>}
              <div className={`t-body space-y-3 ${s.h ? "mt-4" : ""}`}>
                {s.p.map((t) => (
                  <p key={t}>
                    {t.includes("@") && !t.includes(" ") ? <a href={`mailto:${t}`} className="text-white underline underline-offset-4">{t}</a> : t}
                  </p>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      {page.faq && (
        <div className="mt-12 max-w-3xl divide-y divide-line border-y border-line">
          {resolveDeep(site.faq).map((f) => (
            <details key={f.q} className="group py-6">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-6 text-[18px] font-medium tracking-[-0.02em] [&::-webkit-details-marker]:hidden">
                {f.q}
                <IconPlus size={20} className="shrink-0 text-silver transition-transform duration-[var(--dur-hover)] ease-[var(--ease-ios)] group-open:rotate-45" />
              </summary>
              <p className="t-body mt-3 max-w-2xl">{f.a}</p>
            </details>
          ))}
        </div>
      )}
    </article>
  );
}

/** Our story — only the brand's own words, set large, over the brand film's first frame. */
async function About() {
  const best = await getCollection("bestsellers");
  return (
    <article>
      <header className="relative isolate flex min-h-[78svh] items-end overflow-hidden bg-black">
        <div className="absolute inset-0 -z-10">
          <SmartImage src="/media/hero/hero-poster.jpg" alt="" fill priority quality={85} sizes="100vw" className="object-cover [object-position:50%_45%]" />
          <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-black/30" />
        </div>
        <div className="wrap w-full pb-12 pt-40 md:pb-16">
          <h1 className="t-hero animate-rise max-w-[12ch]">Our story</h1>
        </div>
      </header>

      <section className="wrap section-y">
        <Reveal>
          <p className="t-display max-w-[26ch]">{site.brand.about[0]}</p>
          <p className="t-lead mt-8 max-w-xl">{site.brand.about[1]}</p>
        </Reveal>
        <ul className="mt-16 grid border-y border-line md:mt-24 md:grid-cols-3">
          {PILLARS.map((p) => (
            <li key={p.t} className="border-b border-line last:border-b-0 md:border-b-0 md:border-l md:first:border-l-0">
              <Link href={p.href} className="group flex items-center justify-between gap-4 py-8 md:px-8 md:py-12 md:first:pl-0">
                <span className="t-title transition-transform duration-[var(--dur-panel)] ease-[var(--ease-ios)] group-hover:translate-x-2">{p.t}</span>
                <span aria-hidden className="text-ash transition-colors group-hover:text-white">→</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="flex min-h-[60svh] flex-col items-center justify-center px-[var(--pad)] py-24 text-center">
        <Reveal className="flex flex-col items-center">
          <Mark metal className="h-[clamp(7rem,18vw,12rem)]" />
          <p className="t-sub mt-10 max-w-[24ch]">Designed with intention. Worn with Yaqeen.</p>
          <Link href="/shop" className={btn("primary", "lg", "mt-10")}>Shop the collection</Link>
        </Reveal>
      </section>

      {best && best.products.length > 0 && (
        <section className="wrap pb-24">
          <ProductRail products={best.products} header={<h2 className="t-title">Bestsellers</h2>} />
        </section>
      )}
    </article>
  );
}
