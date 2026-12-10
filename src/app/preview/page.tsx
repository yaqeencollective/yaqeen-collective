import Link from "next/link";

export const metadata = { title: "Design preview" };

const ITEMS = [
  ["/", "The original", "The storefront you liked, unchanged. This is the baseline."],
  ["/preview/type", "Type comparison", "Three typefaces on real Yaqeen content: hero, headings, product title and price, navigation, paragraph, button, mobile."],
  ["/preview/hero", "Three hero directions", "A: the product in darkness. B: your footage with a scroll-controlled camera. C: the editorial campaign."],
  ["/preview/inter", "Refined homepage", "The original structure with refined type, tighter copy, and a cinematic move from the hero into a genuine material close-up, then the collection. Also at /preview/geist and /preview/instrument."],
  ["/milestone", "Milestone review", "Proposed wording side by side, navigation and product findings, and the check results. Proposals only."],
] as const;

export default function PreviewIndex() {
  return (
    <main className="wrap top-pad pb-24">
      <p className="pv-tag">Design preview (noindex, not linked from the store)</p>
      <h1 className="t-display mt-3 max-w-[16ch]">Compare directly.</h1>
      <ul className="mt-10 border-t border-white/10">
        {ITEMS.map(([href, title, text]) => (
          <li key={href} className="border-b border-white/10">
            <Link href={href} className="grid gap-1 py-6 md:grid-cols-[18rem_1fr] md:gap-10">
              <span className="t-sub">{title}</span>
              <span className="t-body">{text}</span>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
