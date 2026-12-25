import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Landing } from "@/components/landing";
import { WinterDropForm } from "@/components/winter-drop-form";
import { Placeholder } from "@/components/ui/placeholder";
import { campaignVisible, getCampaign } from "@/lib/campaign";
import { collectingCustomerData } from "@/lib/launch-flags";
import { getConfig } from "@/lib/content";

export const metadata: Metadata = {
  title: "The Winter Drop",
  description: "Register free for early access to Yaqeen's heavyweight hooded Moroccan djellabas. No payment, no commitment.",
  alternates: { canonical: "/winter-drop" },
};

const gbp = (p: number) => `£${(p / 100).toFixed(2)}`;

/**
 * The Yaqeen Winter Drop: a free, non-binding waiting list for heavyweight hooded Moroccan djellabas. It answers 404 on Production until the
 * founder sets `public` in data/campaigns.json. The planned prices are plans, not a former selling price. Registration stays closed until the
 * customer-data switch is on. Photography is shown only once supplied (campaigns.json images).
 */
export default async function WinterDropPage() {
  const c = getCampaign("winter-drop");
  if (!c || !campaignVisible(c)) notFound();
  const { newsletter } = await getConfig();
  const open = c.registrationOpen && collectingCustomerData();
  return (
    <Landing
      eyebrow="Winter Drop"
      title="Built for the cold. Made to be worn."
      lead="Heavyweight hooded Moroccan djellabas, planned for this winter. Register free to hear first. Early access is for people who register here."
      aside={
        <aside className="grid content-start gap-10">
          {c.images.length ? c.images.map((im) => /* eslint-disable-next-line @next/next/no-img-element */ <img key={im.src} src={im.src} alt={im.alt} className="w-full" />) : <div className="relative aspect-[4/5] w-full overflow-hidden"><Placeholder variant="tile" /></div>}
          <div>
            <h2 className="t-sub">The plan</h2>
            <dl className="mt-5 space-y-3 text-ui">
              {c.earlyAccessPence && <div className="flex justify-between gap-6"><dt className="text-silver">Planned early access price</dt><dd className="tabular text-white">{gbp(c.earlyAccessPence)}</dd></div>}
              {c.plannedStandardPence && <div className="flex justify-between gap-6"><dt className="text-silver">Planned standard price</dt><dd className="tabular text-white">{gbp(c.plannedStandardPence)}</dd></div>}
              <div className="flex justify-between gap-6"><dt className="text-silver">Colours planned</dt><dd className="text-white">{(c.colours ?? []).join(", ")}</dd></div>
            </dl>
            <p className="t-small mt-6 max-w-sm">These are planned prices for a collection that is not on sale yet. Quantities will be limited and registering does not guarantee stock. We will email you if and when early access opens, with a private link that works once.</p>
          </div>
        </aside>
      }
    >
      <h2 className="t-sub mb-6">Register for early access</h2>
      <WinterDropForm colours={c.colours ?? []} sizes={c.sizes ?? []} consentText={newsletter.consentText} open={open} />
      <p className="t-small mt-8 max-w-md">Your height and size help us plan quantities. We keep your details privately, use them only for this launch, and delete them after {c.retentionMonths} months. Email support@yaqeencollective.com to be removed sooner.</p>
    </Landing>
  );
}
