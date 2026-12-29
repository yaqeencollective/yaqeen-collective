import type { Metadata } from "next";
import { Landing } from "@/components/landing";
import { EnquiryForm } from "@/components/enquiry-form";

export const metadata: Metadata = { openGraph: { images: [{ url: "/og/partnerships.png", width: 1200, height: 630, alt: "Yaqeen Collective" }] }, twitter: { card: "summary_large_image", images: ["/og/partnerships.png"] },
  title: "Partnerships & bulk orders",
  description: "Bulk and partnership orders for masjids, schools, societies, events and retailers. Yaqeen Collective.",
  alternates: { canonical: "/partnerships" },
};

const WHO = ["Masjids and Islamic institutions", "Schools and university societies", "Weddings, nikahs and events", "Retailers and Muslim-owned businesses", "Organisations gifting with intention"];

/** Reusable B2B landing page. No wholesale prices are published — every enquiry is quoted individually. */
export default function PartnershipsPage() {
  return (
    <Landing
      title="Better, together."
      lead="Planning for a masjid, school, society, event or shop? Tell us what you need and we'll come back to you personally with availability and a quote."
      aside={
        <aside>
          <h2 className="t-sub">Who we work with</h2>
          <ul className="mt-5 space-y-3 text-ui text-silver">
            {WHO.map((w) => <li key={w}>{w}</li>)}
          </ul>
          <p className="t-small mt-8 max-w-xs">Quantities from 10. Colours, sizes and delivery dates are agreed with you before anything is confirmed. We reply by email.</p>
        </aside>
      }
    >
      <EnquiryForm />
    </Landing>
  );
}
