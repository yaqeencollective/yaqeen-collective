import type { Metadata } from "next";
import { getConfig } from "@/lib/content";
import { InterestForm } from "@/components/interest-form";

export const metadata: Metadata = {
  title: "Ramadan — register your interest",
  description: "Tell us what you'd like to see for Ramadan. Nothing here is on sale yet.",
  alternates: { canonical: "/ramadan" },
};

/** Coming-soon / reserve page. Nothing on this page is offered for sale or described as in stock. */
export default async function RamadanPage() {
  const { newsletter } = await getConfig();
  return (
    <div className="wrap top-pad pb-24">
      <header className="max-w-3xl pt-12 md:pt-20">
        <p className="t-label mb-4">Coming soon</p>
        <h1 className="t-hero text-white">Ramadan Nights.</h1>
        <p className="t-lead mt-6 max-w-xl">
          We&apos;re preparing a Ramadan release. Tell us the colours and pieces you&apos;d like to see and we&apos;ll let you know first. Nothing is on sale yet — registering interest doesn&apos;t reserve stock or commit you to anything.
        </p>
      </header>
      <div className="mt-16 max-w-xl border-t border-line pt-12"><InterestForm consentText={newsletter.consentText} /></div>
    </div>
  );
}
