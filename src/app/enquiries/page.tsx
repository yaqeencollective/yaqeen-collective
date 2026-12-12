import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { enquiriesOnly } from "@/lib/launch-flags";
import { ContactForm } from "@/components/contact-form";
import site from "../../../data/site.json";

export const metadata: Metadata = {
  title: "Order by enquiry",
  description: "Our online shop is paused for a short time. Email us about our shemaghs, thobes, kufis and prayer essentials.",
  alternates: { canonical: "/enquiries" },
  robots: { index: false, follow: false },
};

/**
 * Contingency page. Prepared, not active: it exists only while data/site.json launch.mode is "enquiries" (otherwise 404).
 * It takes no payment, shows no stock and promises no availability, price or delivery time.
 */
export default function EnquiriesPage() {
  if (!enquiriesOnly()) notFound();
  const email = site.brand.supportEmail;
  return (
    <div className="wrap top-pad pb-24">
      <header className="max-w-3xl pt-12 md:pt-16">
        <p className="t-label mb-4">Yaqeen Collective</p>
        <h1 className="t-display text-white">Our online shop is paused for a short time.</h1>
        <p className="t-lead mt-5 max-w-xl">You can still ask us about our shemaghs, thobes, kufis and prayer essentials. Email us and we will reply with what is available and how to order. We do not take payment on this page.</p>
        <p className="mt-8"><a href={`mailto:${email}`} className="text-row text-white underline underline-offset-4">{email}</a></p>
        <p className="mt-2 text-meta text-silver">We aim to respond within {site.brand.responseTime}.</p>
      </header>
      <div className="mt-14 border-t border-line pt-12">
        <h2 className="t-sub">Or send a message</h2>
        <div className="mt-6"><ContactForm /></div>
      </div>
    </div>
  );
}
