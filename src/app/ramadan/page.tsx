import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { futureFeaturesPublic } from "@/lib/launch-flags";
import { getConfig } from "@/lib/content";
import { Landing } from "@/components/landing";
import { InterestForm } from "@/components/interest-form";

export const metadata: Metadata = { openGraph: { images: [{ url: "/og/ramadan.png", width: 1200, height: 630, alt: "Yaqeen Collective" }] }, twitter: { card: "summary_large_image", images: ["/og/ramadan.png"] },
  title: "Ramadan: register your interest",
  description: "Tell us what you'd like to see for Ramadan. Nothing here is on sale yet.",
  alternates: { canonical: "/ramadan" },
  // Unvalidated future line: a register-your-interest page, never indexed until the owner approves a launch.
  robots: { index: false, follow: true },
};

/** Coming-soon / reserve page. Nothing on this page is offered for sale or described as in stock. */
export default async function RamadanPage() {
  if (!futureFeaturesPublic()) notFound();
  const { newsletter } = await getConfig();
  return (
    <Landing
      eyebrow="Coming soon"
      title="Ramadan Nights."
      lead="We're preparing a Ramadan release: winter thobes, farwas, portable istinja bottles, prayer mats and gifting boxes. Tell us what you'd like to see and we'll let you know first. Nothing is on sale yet; registering interest doesn't reserve stock or commit you to anything."
    >
      <InterestForm consentText={newsletter.consentText} />
    </Landing>
  );
}
