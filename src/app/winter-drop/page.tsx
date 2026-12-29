import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { WinterDropForm } from "@/components/winter-drop-form";
import { WinterDropExperience } from "@/components/winter-drop-experience";
import { CONSENT, acceptsRegistration, campaignVisible, countdownFor, registrantDiscount } from "@/lib/campaign";
import { loadCampaign } from "@/lib/campaign-config";
import { collectingWinterWaitlist } from "@/lib/launch-flags";
import { legalApproved } from "@/lib/legal";

export const metadata: Metadata = { openGraph: { images: [{ url: "/og/winter.png", width: 1200, height: 630, alt: "Yaqeen Collective" }] }, twitter: { card: "summary_large_image", images: ["/og/winter.png"] },
  title: "The Winter Collection",
  description: "Moroccan hooded djellabas from Yaqeen Collective. Register your interest for exclusive introductory pricing and priority access before the public release.",
  alternates: { canonical: "/winter-drop" },
};

/**
 * The Winter Collection landing page. A free interest list, not a pre-order: no price, discount, delivery date or stock figure is published here
 * (prices and dates are private founder settings). It answers 404 on Production until the founder makes it public, shows only approved imagery
 * (campaigns.json `images`), and the form takes entries only in the "Register interest" state with the customer-data switch on.
 */
import { loadSizeGuide } from "@/lib/winter-config";
import { publicGuide } from "@/lib/size-guide";
import { planColour, variantSize } from "@/lib/winter-inventory";
import { getProducts } from "@/lib/commerce";

async function WinterDropContent({ searchParams }: { searchParams: Promise<{ colour?: string }> }) {
  const { colour: wanted } = await searchParams;
  const c = await loadCampaign("winter-drop");
  if (!c || !campaignVisible(c)) notFound();
  const open = acceptsRegistration(c) && collectingWinterWaitlist() && legalApproved();
  const countdown = countdownFor(c);
  const [guide, products] = await Promise.all([loadSizeGuide(), getProducts().catch(() => [])]);
  const product = products.find((p) => p.handle === c.productHandle);
  const variants = (product?.variants ?? []).flatMap((v) => { const col = planColour(v.title); return col ? [{ id: v.id, colour: col, size: variantSize(v.title), title: v.title }] : []; });
  const preorderOpen = c.state === "preorder_open" && c.redemptionEnabled && Boolean(c.preorderPence);
  const offer = { showPrices: c.showPrices === true, preorderPence: c.preorderPence ?? null, earlyPence: c.earlyAccessPence ?? null, standardPence: c.standardPence ?? null, registerPence: registrantDiscount(c).enabled ? registrantDiscount(c).pence : null, preorderOpen, limit: c.perCustomerLimit, productHandle: c.productHandle ?? "", productTitle: product?.title ?? "Moroccan Hooded Djellaba", variants,
    delivery: preorderOpen && c.datesConfirmed && c.countdownAt ? `Estimated delivery from ${new Date(c.countdownAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}` : null };
  const privacy = (
    <p className="t-small">We use your details only for this collection, keep them privately and delete them after {c.retentionMonths} months. {legalApproved() ? <>Read our <a className="underline underline-offset-4" href="/pages/privacy">privacy notice</a>. </> : "Our privacy notice will be published before registration opens. "}You can unsubscribe or ask us to delete your details at any time: support@yaqeencollective.com.</p>
  );
  return (
    <div className="relative">
      <section className="wrap pb-24 pt-[calc(var(--bar-h)+var(--ann-h)+1rem)] md:pt-[calc(var(--bar-h)+var(--ann-h)+2.5rem)]">
        {countdown && <p className="mx-auto mb-4 max-w-6xl text-meta text-silver">Opens <time dateTime={countdown}>{new Date(countdown).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}</time></p>}
        {c.images.length ? (
          <WinterDropExperience colours={c.colours ?? []} sizes={c.sizes ?? []} images={c.images} consentText={CONSENT.text} open={open} intentPrice={c.preorderPence ? `£${(c.preorderPence / 100).toFixed(2)}` : null} privacy={privacy} guide={publicGuide(guide)} offer={offer} initialColour={(c.colours ?? []).find((x) => x === wanted)} />
        ) : (
          <div className="mx-auto max-w-xl">
            <h1 className="t-sub">Moroccan Hooded Djellaba</h1>
            <div className="mt-6"><WinterDropForm colours={c.colours ?? []} sizes={c.sizes ?? []} consentText={CONSENT.text} open={open} /></div>
            <div className="mt-6">{privacy}</div>
          </div>
        )}
      </section>
    </div>
  );
}

export default function WinterDropPage(props: { searchParams: Promise<{ colour?: string }> }) {
  return <Suspense fallback={<div className="wrap pb-24 pt-[calc(var(--bar-h)+var(--ann-h)+1rem)]" aria-busy="true" role="status"><span className="sr-only">Loading</span><div className="mx-auto grid max-w-6xl gap-8 md:grid-cols-2 md:gap-14"><div className="aspect-[4/5] max-h-[68svh] w-full bg-[#0a0a0a] md:max-h-none" /><div className="grid content-start gap-4"><div className="h-4 w-40 bg-[#0a0a0a]" /><div className="h-9 w-3/4 bg-[#0a0a0a]" /><div className="h-12 w-48 bg-[#0a0a0a]" /></div></div></div>}><WinterDropContent searchParams={props.searchParams} /></Suspense>;
}
