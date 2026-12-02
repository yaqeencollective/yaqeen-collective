import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { btn } from "@/components/ui/button";
import { Reveal } from "@/components/ui/reveal";
import { IconChevron } from "@/components/ui/icons";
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

const VALUES = [
  { n: "01", t: "Quality", d: "Soft, breathable fabrics and careful finishing, chosen to be worn often." },
  { n: "02", t: "Modesty", d: "Clean, considered cuts that honour the Sunnah without compromising on style." },
  { n: "03", t: "Purpose", d: "Every piece is chosen with intention, for the moments that matter — Jumu'ah, Eid and everyday life." },
];

export function generateStaticParams() {
  return Object.keys(pages).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/pages/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const page = pages[slug];
  return page ? { title: page.kicker === "About" ? "About us" : page.title.replace(/\.$/, ""), description: page.description, alternates: { canonical: `/pages/${slug}` } } : {};
}

export default async function ContentPageView({ params }: PageProps<"/pages/[slug]">) {
  const { slug } = await params;
  const page = pages[slug];
  if (!page) notFound();

  return (
    <article className="mx-auto max-w-[1100px] px-5 pb-8 pt-28 lg:px-10 lg:pt-36">
      <p className="kicker">{page.kicker}</p>
      <h1 className="display mt-4 text-[clamp(3rem,8vw,6.5rem)]">{page.title}</h1>

      {slug === "about" && (
        <>
          <p className="headline mt-14 max-w-[26ch] text-[clamp(1.6rem,3.4vw,2.75rem)] text-snow">{site.brand.about[0]}</p>
          <p className="mt-8 max-w-xl text-lg leading-relaxed text-silver">{site.brand.about[1]}</p>
          <div className="mt-20 grid gap-3.5 md:grid-cols-3">
            {VALUES.map((v, i) => (
              <Reveal key={v.n} delay={i * 90}>
                <div className="sheen h-full rounded-[2rem] bg-charcoal p-8 ring-hair">
                  <p className="tabular text-sm font-semibold text-gold">{v.n}</p>
                  <h2 className="headline mt-14 text-2xl">{v.t}</h2>
                  <p className="mt-3 text-[15px] leading-relaxed text-silver">{v.d}</p>
                </div>
              </Reveal>
            ))}
          </div>
          <div className="mt-16 flex flex-wrap gap-3">
            <Link href="/shop" className={btn("primary", "lg")}>Shop the collection</Link>
            <Link href="/pages/contact" className={btn("outline", "lg")}>Contact us</Link>
          </div>
        </>
      )}

      {page.sections.length > 0 && (
        <div className="mt-14 space-y-3.5">
          {page.sections.map((s, i) => (
            <section key={i} className="rounded-[2rem] bg-charcoal p-7 ring-hair sm:p-9">
              {s.h && <h2 className="headline text-xl">{s.h}</h2>}
              <div className={`space-y-3 text-[15px] leading-relaxed text-silver ${s.h ? "mt-4" : ""}`}>
                {s.p.map((t) => (
                  <p key={t}>
                    {t.includes("@") && !t.includes(" ") ? <a href={`mailto:${t}`} className="text-gold">{t}</a> : t}
                  </p>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      {page.faq && (
        <div className="mt-14 divide-y divide-line overflow-hidden rounded-[2rem] bg-charcoal ring-hair">
          {site.faq.map((f) => (
            <details key={f.q} className="group px-7 py-6 sm:px-9">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-6 text-[17px] font-semibold tracking-tight">
                {f.q}
                <IconChevron size={18} className="shrink-0 text-silver transition-transform duration-300 group-open:rotate-90" />
              </summary>
              <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-silver">{f.a}</p>
            </details>
          ))}
        </div>
      )}
    </article>
  );
}
