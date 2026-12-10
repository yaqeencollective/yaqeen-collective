import type { Metadata } from "next";
import Link from "next/link";

/**
 * Consolidated review: proposed wording, navigation and product refinements, and the check results.
 * Proposals only. Nothing on this page is applied to the storefront. Uses the original type scale so "Now" renders as it does today.
 */
export const metadata: Metadata = { title: "Milestone review", robots: { index: false, follow: false } };

const WORDING: { where: string; now: string; next: string; why: string }[] = [
  {
    where: "Home, hero line under the headline",
    now: "Designed with intention. Worn with purpose.",
    next: "Shemaghs, thobes, kufis and prayer essentials.",
    why: "The headline already says \"Worn with Yaqeen.\" so \"Worn with\" appears twice. The new line says what the shop sells. If you prefer to keep your own line, use headline \"Designed with intention.\" and line \"Worn with Yaqeen.\"",
  },
  {
    where: "Home, collections intro",
    now: "Suitable for the masjid, Jumu'ah, Eid and everyday wear.",
    next: "For the masjid, Jumu'ah, Eid and every day.",
    why: "Same meaning in fewer words. Drops \"Suitable for\".",
  },
  {
    where: "Home, shemagh tile",
    now: "Signature & lightweight",
    next: "Signature and lightweight",
    why: "Matches the rest of the copy. The other tiles (Classic Saudi fit, Masri banded, Salah, wherever you are) are specific and stay as they are.",
  },
  {
    where: "Home, brand statement",
    now: "A Deen-driven British Muslim lifestyle brand creating thoughtfully selected menswear and everyday Islamic essentials.",
    next: "A British Muslim brand for menswear and everyday Islamic essentials, chosen for quality, modesty and purpose.",
    why: "\"Lifestyle brand\" and \"thoughtfully selected\" add nothing. The values stay, inside the sentence.",
  },
  {
    where: "Home, three links under the statement",
    now: "Quality   Modesty   Purpose",
    next: "Remove the three links. Keep \"Our story\".",
    why: "A link called \"Quality\" does not say where it goes (screen readers read links on their own, WCAG 2.4.4), and the collections are one section above. Optional: only if you agree.",
  },
  {
    where: "Home, occasions intro",
    now: "Chosen for the moments that matter.",
    next: "Remove the line.",
    why: "Generic. The four occasion tiles already carry the message.",
  },
  {
    where: "Home, reviews heading",
    now: "Worn and trusted",
    next: "Customer reviews",
    why: "\"Trusted\" claims the result before any review exists. The band only shows once genuine reviews are imported. Matches the footer link.",
  },
  {
    where: "Home, delivery strip",
    now: "Dispatch in 1–3 working days. Orders are processed within 1–3 business days.",
    next: "Dispatch in 1–3 working days.",
    why: "The second line repeats the first.",
  },
  {
    where: "Search results and page description",
    now: "Deen-driven British Muslim lifestyle brand. Premium shemaghs, Saudi thobes, Masri kufis and everyday salah essentials, chosen for quality, modesty and purpose.",
    next: "Shemaghs, Saudi thobes, Masri kufis and prayer essentials from a British Muslim brand. Free UK delivery on qualifying orders.",
    why: "\"Premium\" is a claim without proof. Delivery is a real selling point, and the threshold stays in settings, not in copy.",
  },
  {
    where: "Product page, summary (13 of 17 summaries use \"refined\")",
    now: "A refined black shemagh finished with red and cream embroidery for a clean, timeless look.",
    next: "Royal black shemagh with red and cream embroidery.",
    why: "Every product uses the same template. The new line is the product's own facts.",
  },
  {
    where: "Product page, shemagh highlights (identical on 6 products)",
    now: "Premium breathable fabric · Refined embroidery · Clean, versatile design · Suitable for year-round wear",
    next: "80% cotton, 20% viscose · 58 × 58 inches · Red and cream embroidery · Machine washable on a gentle cycle",
    why: "These facts are already in the catalogue (material, size, care). Each product would show its own. Colours and materials are taken per product, not copied across.",
  },
  {
    where: "Product page, thobe highlights",
    now: "Classic Saudi fit · Clean, timeless design · Comfortable structured silhouette · Suitable for Jumu'ah, Eid and everyday wear",
    next: "Classic Ad-Daffa Saudi cut · Sizes 54 to 62 · Tailored, neither loose nor restrictive · For the masjid, Jumu'ah, Eid and every day",
    why: "Uses what the page already says (the cut, the size run, the fit description).",
  },
  {
    where: "Product page, kufi highlights",
    now: "Breathable mesh crown · Comfortable flexible fit · Lightweight structured design · Clean, versatile appearance",
    next: "Breathable mesh crown · Soft elastic band · One size 55 to 57 cm, large 58 to 60 cm · Lightweight",
    why: "Sizes are in the catalogue and answer the first question a buyer has.",
  },
  {
    where: "Al-Layl Collection summary",
    now: "A refined pairing of our best-selling Al-Mukallah black shemagh and the clean simplicity of the An-Nur collection.",
    next: "A pairing of the Al-Mukallah black shemagh and the An-Nur lightweight cotton shemagh.",
    why: "\"Best-selling\" is a sales claim. Keep it only if your order history supports it.",
  },
];

const NAV: { item: string; found: string; verdict: string }[] = [
  { item: "Desktop navigation", found: "Seven links with a sliding underline. Skip link is the first tab stop. Visible focus on all 30 stops tested.", verdict: "Keep." },
  { item: "Mega menus", found: "Four collections and 14 products. A hover panel would add a step to reach what is already one click away.", verdict: "Do not add." },
  { item: "Mobile menu", found: "Full screen list in large type, opens from the button's position, traps focus, closes on Escape and returns focus. Touch targets are 44 px.", verdict: "Keep." },
  { item: "Mobile bottom navigation", found: "Product pages already pin price and Add to bag when you scroll. The menu is one tap and short.", verdict: "Do not add." },
  { item: "Search", found: "Opens from its button, shows popular terms and collections, then live results with photo, name and price. Focus trapped, Escape closes, focus returns.", verdict: "Keep. Arrow key movement through results not tested." },
  { item: "Shopping bag", found: "Side drawer. Empty state explains itself and offers three routes. Same keyboard behaviour as search.", verdict: "Keep. Drawer with items and the add to bag animation not re-tested this round." },
  { item: "Cursor", found: "Native cursor everywhere. The hero drifts a few pixels with the mouse on desktop and stops under reduced motion.", verdict: "Do not add a cursor effect. It would not help anyone buy." },
  { item: "Hero text on mobile", found: "White text over the video measured 4.1:1 against the brightest part of one frame (4.5:1 is the target for small text). Desktop measured 5.4 to 7.2:1.", verdict: "Proposed: slightly stronger dark gradient behind the hero text on phones only." },
  { item: "Hero video size", found: "Desktop hero downloads about 5 MB. Phones get about 2.7 MB.", verdict: "Replace with a lighter cut when new footage is shot. Not worth re-encoding the old footage." },
];

const PRODUCT: { item: string; found: string; verdict: string }[] = [
  { item: "Product cards", found: "Image, name, colour, price, quick add. A second photo shows on hover when a product has one.", verdict: "Keep." },
  { item: "Photo gallery", found: "Swipe gallery on phones, stacked photos on desktop, full screen viewer with zoom.", verdict: "Keep." },
  { item: "Colour and size", found: "Thobe page shows colour swatches and sizes 54, 56, 58, 60, 62 with a size guide. Size 54 is already selected when the page opens.", verdict: "Proposed: no size pre-selected on thobes, so the buyer chooses. A wrong default size means a return. Changes the buying code, so it needs your approval." },
  { item: "Material close ups", found: "Two close ups of embroidered corners exist (1206 px wide). It is not recorded which product each belongs to.", verdict: "Tell me which products they show and I will add them as a second photo." },
  { item: "Wording", found: "Summaries and bullets repeat across products (see wording above).", verdict: "Proposed: facts from the catalogue." },
];

const CHECKS: { check: string; result: string; level: string }[] = [
  { check: "Responsive layout", result: "5 pages at 7 widths from 320 to 1920 px: no sideways scrolling anywhere.", level: "Local browser (Chromium, production build)" },
  { check: "Keyboard", result: "Skip link first. Visible focus on every one of 30 stops on the home page. Menu, search and bag: focus moves in, stays in, Escape closes, focus returns.", level: "Local browser. Not tested: screen readers, other pages' tab order, real keyboards on a phone or tablet." },
  { check: "Contrast", result: "348 text blocks on 4 pages measured, none below the target. One false alarm (the selected filter on the shop page is dark text on white). Text over the hero video sampled separately: desktop 5.4 to 7.2:1, phone 4.1 to 5.2:1.", level: "Local browser, own script. An accessibility tool such as axe was not run." },
  { check: "Reduced motion", result: "With the setting on: no running animations, hero drift off, no video. With it off: 27 animations and drift active.", level: "Local browser emulation" },
  { check: "Load speed", result: "Home on desktop: largest paint 0.5 s, no layout shift. Home on a slow phone profile (1.6 Mbps, 4x slower processor): largest paint 2.1 s, no layout shift. Product page (Al-Mukallah): 0.1 s desktop, 0.8 s phone.", level: "Simulation on this machine's network. Not a real phone or real network." },
  { check: "Scroll smoothness", result: "Product page: smooth (about 60 frames per second). Home on desktop with the hero video playing: about 30 frames per second here, back to 60 with the video off.", level: "Software rendered headless browser, so the video cost is probably exaggerated. A real laptop and phone must confirm." },
  { check: "Regression", result: "See the report: type-check, build and full test suite.", level: "Automated tests, local" },
  { check: "Real devices", result: "None tested. No physical phone, tablet or Safari was used.", level: "Not done" },
];

function Table({ rows, heads }: { rows: string[][]; heads: string[] }) {
  return (
    <div className="mt-6 border-t border-white/10">
      <div className="hidden gap-8 border-b border-white/10 py-3 md:grid md:grid-cols-[14rem_1fr_1fr]">
        {heads.map((h) => (
          <span key={h} className="t-label">{h}</span>
        ))}
      </div>
      {rows.map((r) => (
        <div key={r[0]} className="grid gap-2 border-b border-white/10 py-5 md:grid-cols-[14rem_1fr_1fr] md:gap-8">
          <span className="t-body text-white">{r[0]}</span>
          <span className="t-body">{r[1]}</span>
          <span className="t-body">{r[2]}</span>
        </div>
      ))}
    </div>
  );
}

export default function Milestone() {
  return (
    <main className="wrap top-pad pb-24">
      <p className="t-label">Milestone review, 10 December 2026. Proposals only: nothing here is applied to the storefront.</p>
      <h1 className="t-display mt-3 max-w-[18ch]">Wording, navigation and product pages.</h1>
      <p className="t-lead mt-5 max-w-[60ch]">
        The layout, Inter and the original look stay as they are. Each proposal below says why it is better than what is there now. Where the original is already right, it says so and changes nothing.
      </p>

      <section className="mt-16">
        <h2 className="t-title">1. Wording, side by side</h2>
        <div className="mt-6 border-t border-white/10">
          {WORDING.map((w) => (
            <article key={w.where} className="grid gap-4 border-b border-white/10 py-7 md:grid-cols-[14rem_1fr_1fr] md:gap-8">
              <h3 className="t-label">{w.where}</h3>
              <div>
                <p className="t-label">Now</p>
                <p className="t-lead mt-1 !text-white/60">{w.now}</p>
              </div>
              <div>
                <p className="t-label">Proposed</p>
                <p className="t-lead mt-1 !text-white">{w.next}</p>
                <p className="t-body mt-3 text-sm">{w.why}</p>
              </div>
            </article>
          ))}
        </div>
        <p className="t-body mt-6 max-w-[62ch]">
          Left as they are: the headline &quot;Worn with Yaqeen.&quot;, &quot;Collections&quot;, &quot;Bestsellers&quot;, &quot;The Saudi thobe.&quot;, &quot;Shop by occasion&quot;, the delivery, returns and checkout lines, and the newsletter text (&quot;sent sparingly&quot; is good). &quot;Bestsellers&quot; and the &quot;Inspired by the Sunnah&quot; line on An-Nur need your confirmation that they are true.
        </p>
      </section>

      <section className="mt-20">
        <h2 className="t-title">2. Navigation and interaction</h2>
        <Table heads={["Part", "What I found", "Verdict"]} rows={NAV.map((n) => [n.item, n.found, n.verdict])} />
      </section>

      <section className="mt-20">
        <h2 className="t-title">3. Product experience</h2>
        <Table heads={["Part", "What I found", "Verdict"]} rows={PRODUCT.map((n) => [n.item, n.found, n.verdict])} />
      </section>

      <section className="mt-20">
        <h2 className="t-title">4. Checks and what they do not prove</h2>
        <Table heads={["Check", "Result", "How it was tested"]} rows={CHECKS.map((c) => [c.check, c.result, c.level])} />
      </section>

      <section className="mt-20">
        <h2 className="t-title">5. Cinematic plan</h2>
        <p className="t-body mt-4 max-w-[62ch]">
          The storyboard, the shoot list for real footage, five backdrop prompts and the cost rules are in <code>docs/CINEMATIC_STORYBOARD.md</code> in the repository. Nothing has been generated or bought.
        </p>
        <p className="t-body mt-4">
          <Link href="/preview" className="underline underline-offset-4">Earlier design previews</Link>
        </p>
      </section>
    </main>
  );
}
