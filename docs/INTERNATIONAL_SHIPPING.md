# International shipping (founder request, 20 Dec 2026)

**Status:** built, loaded with the founder-supplied Royal Mail rates and zone mappings, and tested locally; **OFF** until the founder approves the configuration. No live purchase is possible anyway (checkout stays closed until stock, live Stripe and the launch steps are done).

## What the customer sees
UK: unchanged (free over the threshold in `site.json`, otherwise the UK standard price; the old flat "international" option is retired and UK checkout is UK only).
Abroad: in the bag (`/cart`) a "Deliver to" list appears only when at least one destination is enabled. Choosing a country shows the exact price for Royal Mail International Standard and optional International Tracked, plus the customs note for that country, before payment. Checkout recomputes the same figure on the server; the browser sends only a country and a service name.

## The price rule
`customer price = ceil( Royal Mail online postage for the zone and weight band + packaging and handling allowance (default £1.50) )` to the next whole pound. Interpretation recorded: the allowance is added first and the **sum** is rounded up (postage £8.20 + £1.50 = £9.70 gives £10.00). Both the allowance and the rounding are dashboard settings. Bands are up to 2000g. Over 2kg is never priced online (customer is told to email for a quotation). Weight is the sum of recorded unit weights times quantity plus the weighed outer packaging.

## Rates and mappings (loaded 20 Dec 2026)
The founder supplied the Royal Mail online small-parcel tables (International Standard by zone, International Tracked by country or small group, bands to 2000g) and the Standard zone mapping, reviewed 20 December 2026. They are the shipped defaults in `src/lib/intl-seed.ts` (no manual entry); the dashboard stores an override. **The review date is when the figures were checked, not the tariff effective date** (`priceListDate` is left empty until known). The prices exclude customs, duties and processing charges. 63 countries are mapped (every named country in the supplied zone lists that Stripe can ship to; territories such as islands are not mapped and need individual checks; "other destinations" in World Zone 1 that were not named are not mapped either).

- Standard is priced per zone (Europe Zone 1 to 3, World Zone 1 to 3). Tracked is priced per country or small group (for example Ireland, France, "Denmark / Rest of Europe Zone 1", "Pakistan / Rest of World Zone 1"). Each destination therefore has a Standard zone and a Tracked group. Where the supplied Tracked table gives a "Rest of ..." group, each country in that tariff zone that has no row of its own was assigned to it. That assignment is an inference from the table labels and should be confirmed against the Tracked page when a country is approved.
- Tracked is **recommended** (shown first and preselected) when its customer price is the same as or lower than Standard; otherwise Standard is first. Standard is labelled "Not tracked".
- The packaging allowance (GBP 1.50) is added and the sum is rounded up to the next pound, per the earlier instruction.

## Nothing is invented, and nothing is on by default
- **Status per destination:** `blocked` (Russia, Belarus, Iran, North Korea, Syria, Cuba; Russia and Belarus appear in the Europe Zone 3 tariff list but are never offered), `unverified` (rules not checked; includes the US and every non-EU country), `ready` (mapped, customer note drafted, **waiting for your approval**; currently the 27 EU member states) and `enabled`. Only `enabled` destinations are offered, and only while the master switch is on.
- **Approval:** `/admin/settings` has "Approve all Ready destinations": one click sets them Enabled with today's date, then Save. The master switch also needs the outer packaging weight (see below).
- **Weights:** per product in `/admin/readiness`: the item with its own retail packaging, WITHOUT the outer postage mailer or box. The outer mailer or box is weighed once and entered as the packaging weight, and counted once per parcel (no double counting). No weight, no international price for that bag. Gift boxes are not priced abroad until box weights exist.
- **Enabling** is refused unless the destination has a zone, rates on at least one offered service, a rules-checked date and a customer-facing duties note.

## Customs, duties and taxes
- **EU (Ready, not enabled):** import VAT rules are unchanged; from **1 July 2026** low-value consignments (under EUR 150) pay a fixed EUR 3 customs duty per tariff category (temporary to 1 July 2028; European Commission and Council of the EU announcements). The founder's brief also mentions an additional EUR 2 handling fee under November 2026 arrangements: public sources I found report a handling fee but disagree on timing and amount, so it is **unconfirmed**, and Royal Mail's `europeantradeinsights` page could not be read from this environment. The customer note therefore says duty "and carrier handling fees may be charged on delivery" without stating a handling amount. Yaqeen is not VAT-registered and has no IOSS registration, so the recipient may pay import VAT, duty and fees at the door. Confirm against the Royal Mail page before pressing approve.
- **United States (disabled):** duties and prepaid customs charges must be checked against `royalmail.com/usapersonalupdates` (not readable from this environment). Stays `unverified`.
- **Everything else:** `unverified`, with a generic note (duties, taxes and handling fees set by the destination may be charged on delivery; not included in our price). Each needs its country guide checked before approval.
- Restricted goods: textiles are generally unrestricted; fragrance and attar, books and some other items need per-country checks before they are ever offered abroad.

## Not verified (open, do not assume)
Parcel size limits and **compensation limits** per service, per-country service availability (whether Tracked is accepted for a given country), delivery times (none are promised), and the customs items above. The supplied material did not include them; nothing in the code enforces dimensions. Check the service pages before approving a destination and record the date.

## Money tracking
`orders.items.intl` stores service, zone, packed grams and the postage estimate at the time of purchase (Stripe session metadata carries the same). The order detail screen shows customer paid, estimated postage and lets the founder enter the postage actually paid (`orders.shipping_cost_actual_pence`, migration 028, applied additively) and shows the difference.

## Safeguards (tested)
`tests/intl-shipping.test.ts` (engine, validation, float-safe pence, policy copy), `tests/checkout-international.test.ts` (the route: exact amount, browser-supplied amounts ignored, unverified, blocked, missing weight, overweight and unknown service all refused before Stripe), `tests/e2e/intl.cjs` (22 browser checks, 390 and 1440 px, TEST rates). A test fixture (`INTL_SHIPPING_FIXTURE`) is never honoured on Production.

## Founder steps (in order)
1. Weigh the outer packaging (mailer or box) once, and each product as packed WITHOUT the mailer; enter them (packaging in `/admin/settings`, products in `/admin/readiness`).
2. Final approval of the configuration: review the Ready (EU) destinations and press "Approve all Ready destinations" and Save, then switch international delivery on. Unverified countries (including the US) remain off until their customs rules are checked.
3. Approve the delivery and returns wording (`intlPolicySections` in `src/lib/intl-shipping.ts`).
Nothing is purchasable abroad until checkout itself is live.
