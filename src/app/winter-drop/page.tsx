import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { WinterDropForm } from "@/components/winter-drop-form";
import { WinterDropExperience } from "@/components/winter-drop-experience";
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
  const privacy = (
    <p className="t-small">We use your details only for this collection, keep them privately and delete them after {c.retentionMonths} months. {legalApproved() ? <>Read our <a className="underline underline-offset-4" href="/pages/privacy">privacy notice</a>. </> : "Our privacy notice will be published before registration opens. "}You can unsubscribe or ask us to delete your details at any time: support@yaqeencollective.com.</p>
  );
  return (
    <div className="relative">
      <section className="wrap pb-24 pt-[calc(var(--bar-h)+var(--ann-h)+1rem)] md:pt-[calc(var(--bar-h)+var(--ann-h)+2.5rem)]">
        {countdown && <p className="mx-auto mb-4 max-w-6xl text-meta text-silver">Opens <time dateTime={countdown}>{new Date(countdown).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}</time></p>}
        {c.images.length ? (
          <WinterDropExperience colours={c.colours ?? []} sizes={c.sizes ?? []} images={c.images} consentText={CONSENT.text} open={open} intentPrice={c.preorderPence ? `£${(c.preorderPence / 100).toFixed(2)}` : null} privacy={privacy} />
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

export default function WinterDropPage() {
  return <Suspense fallback={<div className="wrap top-pad pb-10" aria-busy="true" />}><WinterDropContent /></Suspense>;
}
