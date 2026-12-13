# Product readiness and purchasing safeguards

Built 12 Dec 2026 (launch brief). Screen: **Dashboard → More → Product readiness** (`/admin/readiness`). No migration: the record lives in `products.metadata.readiness`, so there is no separate supplier system and nothing new to apply.

## The pipeline
Researching, Supplier identified, Awaiting quotation, Sample requested, Sample received, Quality assessment, Commercial assessment, Approved for purchase, Stock ordered, Stock received, Photography required, Ready for publication, Published, Retired. Only you move a product between stages. A supplier replying, a quote arriving or a parcel being delivered changes nothing on the site.

## The publication gate
A product can be switched on for sale only when all seven checks are ticked AND at least one variant has a counted quantity (the database is asked, your ticks are not trusted for that one):
1. Specifications confirmed (material, size, weight, colours)
2. Quality approved on a physical sample or delivered stock
3. Stock received and counted
4. Photography approved (genuine product images)
5. Price approved (landed cost and margin checked)
6. Customer information complete (description, care, sizing)
7. Fulfilment possible (packaging, weight, postage)

Enforced server side in `/api/admin/products` (`PATCH`): turning `purchasable` on, or `lifecycle` to live, for a product that is not already on sale returns "Not ready for sale: …" with the list of what is missing. Switching off is always allowed. Products already live and purchasable today are not blocked (the stock-count rule covers them: an uncounted variant can never be bought). Tests: `tests/readiness.test.ts`.

## Products and variants launch independently
Availability is per variant. A variant with no counted quantity is "Currently unavailable" and cannot be added to the bag or paid for (`src/lib/availability.ts`, `/api/checkout` returns 409). Counting the white thobe in size 54 makes only that size buyable. Nothing requires the whole catalogue to be ready.

## What the public sees
- A live product awaiting its count reads **Currently unavailable** (no date, no promise). A product that sold out reads **Sold out**. Never-launched products (djellaba, Quran, Turkish prayer mat) are not shown at all while `data/site.json → launch.futureFeaturesPublic` is `false` (the shipped value): no page, no search result, no sitemap entry, no waiting-list form. The catalogue records are untouched.
- Hidden for the same reason: `/winter`, `/gifts`, `/gifts/build`, `/ramadan`, the Gifts nav link, the footer Winter and Gifting links, and the newsletter and community wording about Ramadan releases. Turning `futureFeaturesPublic` on (a deliberate edit and deploy, with your approval) brings them back exactly as they were.

## Supplier research you gave me (NOT verified, not acted on)
Recorded so nothing is lost. None of it has been checked, contacted or quoted from here, and none of it appears on the site.
- **Hooded heavyweight Moroccan djellabas.** Candidates you named: Wholesale Thobes (WhatsApp +44 7864 037069), Zinxsouk (Birmingham), MenThobes, Al Khayat, Raheb, Jabador. Plan: one sample first, then 5 to 10 pieces.
- **Quran gifting.** OBRNHOMEN (mixed trial of 5 to 10; Turkish chenille mats quoted at US$5 each excluding landed cost), Darussalam, Taj Company, Oriental Trade, Royal Sejadah. Preferred: Arabic-only Uthmani Mushaf, medium size, 15 lines (13 acceptable); simple premium medium Turkish-style prayer mat.
- **Gift packaging.** Custom Box Point (£152 for 10, £289 for 25: rejected), BoxesGen (minimum 100: unsuitable), Xiamen Usmile (on hold, about £100 sample), Plus Printers (needs dimensions and logo), LD Packaging (alternative). **Do not buy custom packaging until the Quran and mat dimensions are confirmed.**
- **WuduMate** wudu and istinja bottles: phase two.
- **Portable prayer mats: about 270 existing.** Not verified stock. **Private since 13 Dec 2026** (`launch.privateProducts` in `data/site.json`): not shown, not searchable, not in the sitemap or Google feed, and not purchasable; stock and records are kept, and admin can still count them. Intended uses, none activated: TikTok Shop, complimentary customer gifts, private prospecting gifts. No automatic gifting rule exists and none is created without approval. Before buying more, see whether better photography and positioning would move the existing ones.

## Purchasing safeguards (for you and any agent)
- Initial sourcing budget about £300; **no automatic spending**; nothing is bought without your decision.
- Prefer UK suppliers; compare at least two genuine written quotes; one paid sample per product; inspect it yourself; work out the **landed** cost (goods, shipping, duty, import VAT, packaging) before the price; check margin after card fees (the Launch screen does this maths); order small.
- Never publish a date or delivery promise taken from a supplier's estimate. A product goes public only through the gate above.
