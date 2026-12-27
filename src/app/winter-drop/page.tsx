import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import Image from "next/image";
import { WinterDropForm } from "@/components/winter-drop-form";
import { Placeholder } from "@/components/ui/placeholder";
import { CONSENT, acceptsRegistration, campaignVisible, countdownFor } from "@/lib/campaign";
import { loadCampaign } from "@/lib/campaign-config";
import { collectingWinterWaitlist } from "@/lib/launch-flags";
import { legalApproved } from "@/lib/legal";

export const metadata: Metadata = {
  title: "The Winter Collection",
  description: "Moroccan hooded djellabas from Yaqeen Collective. Register your interest for exclusive introductory pricing and priority access before the public release.",
  alternates: { canonical: "/winter-drop" },
};

/**
 * The Winter Collection landing page. A free interest list, not a pre-order: no price, discount, delivery date or stock figure is published here
 * (prices and dates are private founder settings). It answers 404 on Production until the founder makes it public, shows only approved imagery
 * (campaigns.json `images`), and the form takes entries only in the "Register interest" state with the customer-data switch on.
 */
async function WinterDropContent() {
  const c = await loadCampaign("winter-drop");
  if (!c || !campaignVisible(c)) notFound();
  const open = acceptsRegistration(c) && collectingWinterWaitlist() && legalApproved();
  const countdown = countdownFor(c);
  return (
    <div className="relative">
      <section className="wrap top-pad pb-10">
        <header className="mx-auto max-w-3xl pt-14 text-center md:pt-24">
          <p className="t-label mb-5 text-gold">The Winter Collection</p>
          <h1 className="t-hero text-white">Moroccan Hooded Djellabas</h1>
          <p className="t-lead mx-auto mt-7 max-w-xl">Be among the first to experience our upcoming collection.</p>
          <p className="mx-auto mt-4 max-w-xl text-row text-silver">Register your interest for exclusive introductory pricing and priority access before the public release.</p>
          {countdown && <p className="mt-6 text-meta text-silver">Opens <time dateTime={countdown}>{new Date(countdown).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}</time></p>}
          <a href="#join" className="press mt-10 inline-flex min-h-12 items-center rounded-full bg-white px-8 text-ui font-medium text-black">Join the waiting list</a>
          <p className="mt-4 text-meta text-ash">Free to register. No obligation to purchase.</p>
        </header>
      </section>
      <section aria-label="The collection" className="wrap pb-16">
        <div className="mx-auto grid max-w-5xl grid-cols-2 gap-3 md:grid-cols-3">
          {c.images.length
            ? c.images.map((im) => <div key={im.src} className="relative aspect-[4/5] overflow-hidden"><Image src={im.src} alt={im.alt} fill sizes="(min-width:768px) 320px, 50vw" className="object-cover" /></div>)
            : [0, 1].map((i) => <div key={i} className="relative aspect-[4/5] overflow-hidden"><Placeholder variant="tile" /></div>)}
        </div>
        {c.images.some((im) => im.concept) && <p className="mx-auto mt-4 max-w-5xl text-center text-meta text-ash">Concept imagery. Final product photography to follow; fabric, colour and detailing may differ slightly.</p>}
      </section>
      <section id="join" className="wrap border-t border-line pb-28 pt-16">
        <div className="mx-auto max-w-xl">
          <h2 className="t-sub">Join the waiting list</h2>
          <p className="mt-3 text-ui text-silver">Tell us a little so we can offer you the right colour and size first. Registering is free, commits you to nothing and does not reserve stock.</p>
          <div className="mt-8"><WinterDropForm colours={c.colours ?? []} sizes={c.sizes ?? []} consentText={CONSENT.text} open={open} intentPrice={c.preorderPence ? `£${(c.preorderPence / 100).toFixed(2)}` : null} /></div>
          <p className="t-small mt-8">We use your details only for this collection, keep them privately and delete them after {c.retentionMonths} months. {legalApproved() ? <>Read our <a className="underline underline-offset-4" href="/pages/privacy">privacy notice</a>. </> : "Our privacy notice will be published before registration opens. "}You can unsubscribe or ask us to delete your details at any time: support@yaqeencollective.com.</p>
        </div>
      </section>
    </div>
  );
}

export default function WinterDropPage() {
  return <Suspense fallback={<div className="wrap top-pad pb-10" aria-busy="true" />}><WinterDropContent /></Suspense>;
}
