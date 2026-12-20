# International shipping (founder request, 20 Dec 2026)

**Status:** built and tested locally; **OFF** until the founder enters verified rates and enables destinations. No live purchase is possible anyway (checkout stays closed until stock, live Stripe and the launch steps are done).

## What the customer sees
UK: unchanged (free over the threshold in `site.json`, otherwise the UK standard price; the old flat "international" option is retired and UK checkout is UK only).
Abroad: in the bag (`/cart`) a "Deliver to" list appears only when at least one destination is enabled. Choosing a country shows the exact price for Royal Mail International Standard and optional International Tracked, plus the customs note for that country, before payment. Checkout recomputes the same figure on the server; the browser sends only a country and a service name.

## The price rule
`customer price = ceil( Royal Mail online postage for the zone and weight band + packaging and handling allowance (default £1.50) )` to the next whole pound. Interpretation recorded: the allowance is added first and the **sum** is rounded up (postage £8.20 + £1.50 = £9.70 gives £10.00). Both the allowance and the rounding are dashboard settings. Bands are up to 2000g. Over 2kg is never priced online (customer is told to email for a quotation). Weight is the sum of recorded unit weights times quantity plus the weighed outer packaging.

## Nothing is invented
- **Rates:** none are built in. The founder pastes them in `/admin/settings` (one band per line: zone, up to grams, price), from the ONLINE column of the Royal Mail page.
- **Zones:** each destination's zone is typed from Royal Mail's country guide. Every destination starts `unverified` (off); Russia, Belarus, Iran, North Korea, Syria and Cuba are seeded `blocked`.
- **Weights:** per product, in `/admin/readiness` ("Packed weight per unit, grams"), from a real scale. **No weight, no international price** for that bag. Gift boxes are never priced abroad until box weights exist. The outer packaging (mailer or box) must also be weighed and entered, or the master switch cannot be turned on.
- **Enabling a destination** needs: zone, rates for that zone on a service offered there, the date its customs and restriction rules were checked, and the duties note customers will read. The save is refused otherwise.

## Sources and review dates (record on each review, in the dashboard)
| Source | URL | Used for |
|---|---|---|
| Royal Mail International Standard | https://www.royalmail.com/sending/international/international-standard | online postage by zone and band to 2kg |
| Royal Mail International Tracked | https://www.royalmail.com/sending/international/international-tracked | tracked postage; countries covered |
| Royal Mail country guides | https://www.royalmail.com/sending/international/country-guides | zone per country, restrictions, customs forms |
Royal Mail publishes new prices each April (and may update mid-year, an October 2026 list exists). Review before every price change and at least quarterly.

**Verification limit (honest):** royalmail.com refuses automated requests from this build environment (HTTP 403, Akamai), so I could NOT read the live pages and entered no prices. Search snippets of third-party sites disagreed with each other, so none were used. The founder (or I, from a pasted table or screenshot) enters the figures.

## Customs, duties and taxes: what is known and what is not
- **EU:** import VAT rules for goods entering the EU are unchanged; from **1 July 2026** low-value consignments (under EUR 150) pay a fixed EUR 3 customs duty per tariff line instead of being duty-free, a temporary measure to 1 July 2028 (European Commission and Council of the EU announcements; a further handling fee is reported but unconfirmed). Yaqeen is not VAT-registered and has no IOSS registration, so the recipient may pay import VAT, duty and carrier handling fees on delivery. The shipping page says this plainly; the per-country note repeats it. **Founder decision needed** before enabling EU countries: accept that customers may face charges at the door, or restrict the EU.
- **United States:** NOT verified. Do not enable until the current rules for postal parcels from the UK (duty on low-value gifts and any "prepaid duties" requirement of the carrier) are confirmed from an official source (Royal Mail US page, US CBP) and written into the note.
- **Everything else (UAE, Saudi Arabia, Malaysia, Canada, Australia and the rest):** unverified; each needs its own country guide check.
- Restricted goods: textiles are generally unrestricted, but attar and fragrance, books and some items need checking per country before they are ever offered abroad.

## Money tracking
`orders.items.intl` stores service, zone, packed grams and the postage estimate at the time of purchase (Stripe session metadata carries the same). The order detail screen shows customer paid, estimated postage and lets the founder enter the postage actually paid (`orders.shipping_cost_actual_pence`, migration 028, applied additively) and shows the difference.

## Safeguards (tested)
`tests/intl-shipping.test.ts` (engine, validation, float-safe pence, policy copy), `tests/checkout-international.test.ts` (the route: exact amount, browser-supplied amounts ignored, unverified, blocked, missing weight, overweight and unknown service all refused before Stripe), `tests/e2e/intl.cjs` (22 browser checks, 390 and 1440 px, TEST rates). A test fixture (`INTL_SHIPPING_FIXTURE`) is never honoured on Production.

## Founder steps (in order)
1. Weigh one packed order's outer packaging; weigh each product as packed (a few grams of accuracy is fine) and enter the weights.
2. Open the Royal Mail Standard and Tracked pages in your own browser; paste the ONLINE bands per zone (to 2000g) into `/admin/settings`, with the price list date.
3. For each destination you want: enter the zone from the country guide, check customs rules, write the note, set the date, switch it to Enabled. Start with a short list (I suggest Ireland, EU countries you want, then the Gulf).
4. Approve the delivery and returns wording (`intlPolicySections` in `src/lib/intl-shipping.ts`).
5. Switch international delivery on. Nothing is purchasable abroad until checkout itself is live.
