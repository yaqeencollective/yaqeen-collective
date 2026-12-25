# The Yaqeen Winter Drop (waitlist and early access), built 26 Dec 2026

**Status: built, tested locally, NOT live.** The public page is hidden (404) on Production, customer data collection is closed, early access purchases are off, no email is ever sent automatically, and migration 029 is prepared but not yet applied to the live database (applying it needs the founder's go-ahead together with the deployment).

## What exists
| Part | Where | Notes |
|---|---|---|
| Landing page | `/winter-drop` | Black, white, gold whisper, Inter, mobile first. Planned early access price £44.99 and planned standard price £54.99 shown as plans, never as a former price, no strike-through. States free, non-binding, no guarantee of stock. Photography slot reads `images` in `data/campaigns.json` and shows quiet negative space until real photos are supplied. Answers 404 on Production until `public` is true. |
| Registration form | `src/components/winter-drop-form.tsx`, `POST /api/winter-drop` | First name, email, height (cm or feet and inches), usual size, colour (Black, Charcoal grey, Navy), optional chest, optional phone, separate unticked optional marketing consent, UTM tags and referral code captured. Honeypot, per-IP rate limit, server-side validation, one row per email per campaign (database unique key), identical answer for a repeat, 503 with the support address while collection is closed. Sends no email. |
| Storage | migration `029_campaign_waitlists.sql` (extends `waitlist_entries`, adds append-only `waitlist_events`) | Admin-only (RLS, no anon access). Retention date per row (12 months, proposed), erasure is an UPDATE that blanks personal fields. Tested on real PostgreSQL. |
| Founder dashboard | `/admin/winter-drop` (More menu, "Winter Drop") | Totals and unique people; demand by colour, size, height, source, UTM campaign and referral code; colour by size grid; inventory scenarios at 20, 30 and 40% buying (scenarios, not predictions); conversion (registrants who later bought, matched by email) and revenue (early access orders, matched revenue, net of refunds, test orders excluded); per-person history of consent and contact; order-planning export with no personal data; full export (personal data, confirmed and audit logged); retention erase; per-person unsubscribe and erase. |
| Email drafts | "Draft email" in the dashboard | Personalised text goes through the existing outreach gate and approval flow (`submitDraft`): hash-bound approval in Sales and sourcing, Gmail draft created only by the founder from there, sent only by the founder. Without early access open the draft promises nothing and includes no link. |
| Early access redemption | `/winter-drop/claim/[token]`, `/api/checkout` | Private, single-use, expiring link (32 random bytes, only the hash is stored). Prices exactly one unit of the campaign product at the early access price on the server, ignoring anything sent by the browser; an atomic claim stops two purchases at once; the Stripe webhook marks the entry converted. **Cannot be used while `redemptionEnabled` is false** (the shipped value). |
| Gift-box waitlist | `data/campaigns.json` key `gift-box` | Defined, `registrationOpen` false, `public` false, rejected by the API (404). Activating it later needs only its config plus a form; the tables and routes are shared. Not published. |

## What the founder must do before it goes live (in order, none done)
1. Privacy notice, ICO status and legal details approved (`docs/FOUNDER_TODO.md`), including confirming the 12 month retention period (and the wording on the page and form).
2. Approve applying migration 029 to the live database (additive, re-runnable, no data changed).
3. Add authentic photography to `images` in `data/campaigns.json` (optional but advised).
4. Set `public` to true and switch `COLLECT_CUSTOMER_DATA=on` in Production (the existing launch switch), then deploy from git.
5. Early access purchases: only after live Stripe is verified, stock is counted, a delivery timeline is verified and the djellaba price and variants exist in the catalogue; then set `redemptionEnabled` to true. Until then no link can be redeemed.

## Things to know
- The catalogue product behind the Winter Drop is `heavyweight-moroccan-djellaba` (currently hidden, variants priced 54.99 to 59.99). The planned standard price on the page comes from `data/campaigns.json` (5499), not the catalogue; reconcile the catalogue prices before launch. Its option names must include the colours and sizes in `campaigns.json` for the claim page to find a variant.
- Free delivery over £50 and delivery cost still apply at checkout; an early access order is one £44.99 item, so UK delivery (£3.95) applies.
- The page promises no delivery date. Do not add one until a supplier has confirmed it in writing.
- Email matching of registrants to buyers is an attribution estimate.
