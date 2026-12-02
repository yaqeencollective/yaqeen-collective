import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { btn } from "@/components/ui/button";
import { IconPlus } from "@/components/ui/icons";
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
    <article className="wrap top-pad pb-8">
      <h1 className="t-display max-w-[16ch]">{page.title}</h1>

      {slug === "about" && (
        <>
          <p className="t-sub mt-12 max-w-[34ch] !text-[clamp(1.5rem,3vw,2.5rem)] !leading-[1.15] text-white">{site.brand.about[0]}</p>
          <p className="t-lead mt-8 max-w-xl">{site.brand.about[1]}</p>
          <dl className="mt-20 grid gap-10 border-t border-line pt-10 md:grid-cols-3">
            {VALUES.map((v) => (
              <div key={v.n}>
                <dt className="text-[15px] font-medium text-white">{v.t}</dt>
                <dd className="t-body mt-2 max-w-xs">{v.d}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-14 flex flex-wrap gap-3">
            <Link href="/shop" className={btn("primary", "lg")}>Shop the collection</Link>
            <Link href="/pages/contact" className={btn("outline", "lg")}>Contact us</Link>
          </div>
        </>
      )}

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
          {site.faq.map((f) => (
            <details key={f.q} className="group py-6">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-6 text-[18px] font-medium tracking-[-0.02em] [&::-webkit-details-marker]:hidden">
                {f.q}
                <IconPlus size={20} className="shrink-0 text-silver transition-transform duration-300 ease-[var(--ease-ios)] group-open:rotate-45" />
              </summary>
              <p className="t-body mt-3 max-w-2xl">{f.a}</p>
            </details>
          ))}
        </div>
      )}
    </article>
  );
}
