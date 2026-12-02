import type { Metadata } from "next";
import { notFound } from "next/navigation";
import site from "../../../../data/site.json";

type Section = { h?: string; p: string[] };
type ContentPage = { title: string; description: string; sections: Section[]; faq?: boolean };

const pages: Record<string, ContentPage> = {
  about: {
    title: "About us",
    description: site.brand.about[0],
    sections: [{ p: [...site.brand.about, "Designed with intention. Worn with Yaqeen."] }],
  },
  faq: { title: "FAQ", description: "Answers on delivery, returns, restocks and orders.", sections: [], faq: true },
  contact: {
    title: "Contact",
    description: "Get in touch with Yaqeen Collective.",
    sections: [
      { p: ["We're here to help. If you have any questions about our products, your order or anything else, please get in touch."] },
      { h: "Email", p: [site.brand.supportEmail, `We aim to respond within ${site.brand.responseTime}.`] },
      { h: "For order enquiries, please include", p: ["Your full name", "Your order number", "Clear details of your query"] },
      { h: "Hours", p: [site.brand.supportHours] },
      { p: ["May Allah place barakah in your purchase."] },
    ],
  },
  shipping: { title: site.policies.shipping.title, description: "Delivery times, costs and free UK delivery.", sections: site.policies.shipping.sections },
  returns: { title: site.policies.returns.title, description: "Our 14-day returns and refunds policy.", sections: site.policies.returns.sections },
};

export function generateStaticParams() {
  return Object.keys(pages).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/pages/[slug]">): Promise<Metadata> {
  const page = pages[(await params).slug];
  return page ? { title: page.title, description: page.description, alternates: { canonical: `/pages/${(await params).slug}` } } : {};
}

export default async function ContentPageView({ params }: PageProps<"/pages/[slug]">) {
  const page = pages[(await params).slug];
  if (!page) notFound();

  return (
    <article className="mx-auto max-w-2xl px-5 pt-14">
      <h1 className="font-serif text-4xl">{page.title}</h1>
      <div className="mt-8 space-y-8 leading-relaxed">
        {page.sections.map((s, i) => (
          <section key={i}>
            {s.h && <h2 className="mb-2 font-medium">{s.h}</h2>}
            {s.p.map((t) => <p key={t} className="text-stone">{t}</p>)}
          </section>
        ))}
        {page.faq && (
          <div className="divide-y divide-sand border-y border-sand">
            {site.faq.map((f) => (
              <details key={f.q} className="py-4">
                <summary className="cursor-pointer list-none font-medium">{f.q}</summary>
                <p className="mt-2 text-stone">{f.a}</p>
              </details>
            ))}
          </div>
        )}
      </div>
    </article>
  );
}
