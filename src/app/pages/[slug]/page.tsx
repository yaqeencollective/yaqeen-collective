import { ContactForm } from "@/components/contact-form";
import { resolveDeep, settingsOf } from "@/lib/settings";
import { getShippingConfig, getIntlPublic } from "@/lib/shipping-settings";
import { intlPolicySections } from "@/lib/intl-shipping";
import type { Metadata } from "next";
import Link from "next/link";
import QRCode from "qrcode";
import { notFound } from "next/navigation";
import { IconPlus } from "@/components/ui/icons";
import { SmartImage } from "@/components/ui/smart-image";
import { Reveal } from "@/components/ui/reveal";
import { WovenMark } from "@/components/ui/woven-mark";
import { ProductRail } from "@/components/product-card";
import { getCollection } from "@/lib/commerce";
import { cardImage } from "@/lib/media-roles";
import { legalPage, NEW_PAGES } from "@/lib/legal";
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
  { t: "Quality", href: "/collections/signature-shemaghs", handle: "signature-shemaghs" },
  { t: "Modesty", href: "/collections/saudi-thobes", handle: "saudi-thobes" },
  { t: "Purpose", href: "/collections/prayer-essentials", handle: "prayer-essentials" },
];

/** Approved legal text replaces the old returns/shipping text; privacy, terms and cookies exist only once approved. */
function pageFor(slug: string): ContentPage | undefined {
  const approved = legalPage(slug);
  if (approved) return approved;
  return NEW_PAGES.includes(slug as never) ? undefined : pages[slug];
}

export function generateStaticParams() {
  return [...Object.keys(pages), ...NEW_PAGES].map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/pages/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const ship = settingsOf(await getShippingConfig());
  const raw = pageFor(slug);
  const page = raw && resolveDeep(raw, ship);
  return page ? { title: page.kicker === "About" ? "About us" : page.title.replace(/\.$/, ""), description: page.description, alternates: { canonical: `/pages/${slug}` } } : {};
}

export default async function ContentPageView({ params }: PageProps<"/pages/[slug]">) {
  const { slug } = await params;
  const ship = settingsOf(await getShippingConfig());
  const raw = pageFor(slug);
  const base = raw && resolveDeep(raw, ship);
  if (!base) notFound();
  const page = { ...base, sections: [...base.sections, ...intlPolicySections(slug, await getIntlPublic())] };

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

      {slug === "contact" && <div className="mt-12 border-t border-line pt-10"><h2 className="t-sub mb-6">Send us a message</h2><ContactForm /></div>}

      {page.faq && (
        <div className="mt-12 max-w-3xl divide-y divide-line border-y border-line">
          {resolveDeep(site.faq, ship).map((f) => (
            <details key={f.q} className="disclosure group">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-6 py-6 text-row font-medium tracking-[-0.02em] [&::-webkit-details-marker]:hidden">
                {f.q}
                <IconPlus size={20} className="shrink-0 text-silver transition-transform duration-[var(--dur-hover)] ease-[var(--ease-out)] group-open:rotate-45" />
              </summary>
              <p className="t-body -mt-3 max-w-2xl pb-6">{f.a}</p>
            </details>
          ))}
        </div>
      )}
    </article>
  );
}

/** Goes through our own tracked link, so the Channel address stays editable in the dashboard and an unset one lands on /community. */
const channelCode = (() => {
  const { modules } = QRCode.create("https://yaqeencollective.com/go/whatsapp/channel?source=our-story-qr", { errorCorrectionLevel: "M" });
  return { size: modules.size, cells: Array.from(modules.data, (d) => (d ? "1" : "0")).join("") };
})();

/** Our story — only the brand's own words, set large, over the brand film's first frame. */
async function About() {
  const best = await getCollection("bestsellers");
  const pillarRows = await Promise.all(PILLARS.map(async (pl) => { const c = await getCollection(pl.handle); return { ...pl, empty: !c, image: cardImage(c?.products[0]?.images ?? []) }; }));
  // A pillar whose range has nothing public in it (for example its only product is private) keeps its place but links to the shop, not an empty page.
  const pillars = pillarRows.map((p) => (p.empty ? { ...p, href: "/shop", image: best?.products[0] ? cardImage(best.products[0].images) : p.image } : p));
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
        <ul className="mt-16 grid gap-x-5 gap-y-10 md:mt-24 md:grid-cols-3">
          {pillars.map((pl) => (
            <li key={pl.t}>
              <Link href={pl.href} className="group block">
                <span className="relative block aspect-square w-full overflow-hidden bg-obsidian">
                  <SmartImage src={pl.image?.url} alt="" fill sizes="(min-width:768px) 30vw, 100vw" className="object-cover transition-transform duration-[var(--dur-panel)] ease-[var(--ease-out)] group-hover:scale-[1.02]" />
                </span>
                <span className="mt-5 flex items-center justify-between gap-4 border-b border-line pb-4">
                  <span className="t-title">{pl.t}</span>
                  <span aria-hidden className="text-ash transition-colors group-hover:text-white">→</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <WovenMark
        code={channelCode}
        action={
          <>
            <p className="t-sub hidden md:mt-8 md:block">Scan to follow Yaqeen on WhatsApp</p>
            <p className="t-small mt-2 max-w-[34ch]">Announcements, reminders and previews, and nobody sees your number.</p>
            {/* A plain link on purpose: it is a tracked redirect, so it must never be prefetched. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/go/whatsapp/channel?source=our-story" className="press mt-6 inline-flex min-h-12 items-center rounded-full bg-white px-7 text-ui font-medium text-black">Follow on WhatsApp</a>
          </>
        }
      >
        <p className="t-sub max-w-[24ch]">Designed with intention. Worn with Yaqeen.</p>
      </WovenMark>

      {best && best.products.length > 0 && (
        <section className="wrap pb-24">
          <ProductRail products={best.products} header={<h2 className="t-title">Bestsellers</h2>} />
        </section>
      )}
    </article>
  );
}
