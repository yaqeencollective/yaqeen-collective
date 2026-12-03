import type { Metadata } from "next";
import { EnquiryForm } from "@/components/enquiry-form";

export const metadata: Metadata = {
  title: "Partnerships & bulk orders",
  description: "Bulk and partnership orders for masjids, schools, societies, events and retailers — Yaqeen Collective.",
  alternates: { canonical: "/partnerships" },
};

const WHO = ["Masjids and Islamic institutions", "Schools and university societies", "Weddings, nikahs and events", "Retailers and Muslim-owned businesses", "Organisations gifting with intention"];

/** Reusable B2B landing page. No wholesale prices are published — every enquiry is quoted individually. */
export default function PartnershipsPage() {
  return (
    <div className="wrap top-pad pb-24">
      <header className="max-w-3xl pt-12 md:pt-20">
        <h1 className="t-hero text-white">Better, together.</h1>
        <p className="t-lead mt-6 max-w-xl">
          Planning for a masjid, school, society, event or shop? Tell us what you need and we&apos;ll come back to you personally with availability and a quote.
        </p>
      </header>
      <div className="mt-16 grid gap-14 border-t border-line pt-12 md:grid-cols-[1fr_1.6fr] md:gap-20">
        <aside>
          <h2 className="t-sub">Who we work with</h2>
          <ul className="mt-5 space-y-3 text-[15px] text-silver">
            {WHO.map((w) => <li key={w}>{w}</li>)}
          </ul>
          <p className="t-small mt-8 max-w-xs">Quantities from 10. Colours, sizes and delivery dates are agreed with you before anything is confirmed. We reply by email.</p>
        </aside>
        <EnquiryForm />
      </div>
    </div>
  );
}
