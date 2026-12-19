# Yaqeen Collective — growth, CRM, dashboard & AI roadmap

Status key: ✅ built · 🧱 foundation in the repo, not live · 📋 planned. **Nothing here changes DNS, activates live payments, publishes marketing, sends email or buys a subscription without owner approval.**

## 1. Priorities before Ramadan 2027
| P | Initiative | State |
|---|---|---|
| P0 | Typography, hero loop, collection discovery, Our Story | ✅ (v5) |
| P0 | Independent checkout (Stripe test → live) + founder dashboard | 🧱 checkout built, dashboard next |
| P1 | Newsletter + welcome offer | 🧱 form, landing page, quiet prompt, `/api/subscribe`, migration 003 (needs Supabase + email provider) |
| P1 | CRM + abandoned-checkout recovery | 🧱 event model + segments in `src/lib/crm/events.ts`; needs provider + Stripe webhook |
| P1 | Ramadan / Eid gifting collections + landing pages | 📋 (see §4) |
| P1 | AI-assisted social content | 📋 |
| P2 | Supplier research agent · campaign automation | 📋 |
| P3 | Giveaway / competition landing pages | 📋 (do not launch) |

## 2. Conversion architecture (built as foundations)
- **Newsletter**: `config.newsletter` (dashboard-editable): headline, body, consent wording, prompt timing, and an **incentive that is OFF by default** (`incentive.enabled=false`). Turn it on only when codes can actually be issued and the margin is checked — the UI never advertises an offer the checkout can't honour.
- **Prompt** (`NewsletterPrompt`): not modal; appears once after ≥45 s *and* ≥55 % scroll, never on product/cart/checkout/newsletter pages, never when the footer form is on screen, then silent for 30 days. All values editable.
- **Consent**: explicit unticked checkbox; the exact wording shown is stored in `subscribers.consent_text` and every change appended to `consent_events` (UK GDPR accountability). Status starts `pending`; double opt-in confirmation + unsubscribe link are sent by the email provider once connected. Honeypot field + server validation (`lib/newsletter.ts`, tested). Without Supabase the API answers 503 honestly.
- **Offers table** (`offers`, `discount_codes`): percent / fixed / free shipping / free gift / bundle, spend thresholds, `min_margin` guard, `stackable=false` by default, date windows. Free-gift offers can name a prayer mat (`gift_handle`) — applied only if stock > 0 and margin holds. Codes map to Stripe Coupons/Promotion Codes at checkout (server-side; client never sets prices).
- **Profitability gate before activating any discount**: contribution margin = price − COGS − delivery − Stripe fee (1.5 % + 20p UK cards). Rule of thumb: a first-order % must leave ≥ 30 % contribution margin on the basket; spend-threshold gifts must cost < 40 % of the incremental margin they unlock. (Numbers are starting guardrails — set real COGS in the dashboard.)
- **Average order value**: complementary recommendations (rail on product page exists; next: "complete the look" by type pairing kufi+shemagh+prayer mat), bundles (`offers.kind='bundle'`), free-UK-delivery progress bar (built).

## 3. CRM & lifecycle (provider-neutral)
Events (`src/lib/crm/events.ts`): newsletter_signup, first_visit, product_viewed, added_to_bag, checkout_started, purchase_completed, returning_customer, repeat_purchase, customer_inactive, discount_redeemed, back_in_stock_interest. Segments + journeys are declared in `SEGMENTS` (welcome, checkout recovery ≤2 messages, first-purchase follow-up, repeat/gifting, inactivity ≤1/60 days, Ramadan interest).

**Privacy rules** (enforced by `mayRecord`, tested): anonymous behaviour is stored only with analytics consent (random first-party id, no fingerprinting); no anonymous → email joining without a lawful basis; marketing only to `subscribed` contacts with an unsubscribe link; transactional messages (order confirmation) are separate from marketing. A cookie/consent banner is required before any analytics — not built yet; until then **no behavioural tracking is on**.

**Provider evaluation** (indicative — verify current pricing before buying):
| | Fit at Yaqeen's size | Notes |
|---|---|---|
| **Brevo** | **Best start.** Free tier (daily send cap), automations, forms, SMS add-on; UK/EU-hosted, GDPR-oriented | Weaker ecommerce segmentation than Klaviyo; fine for welcome/abandon/winback flows |
| Klaviyo | Best ecommerce flows & revenue attribution | Cost scales with contacts; adopt once monthly revenue justifies it |
| HubSpot | Strong CRM/sales | Overkill + expensive for a single-founder store; skip |
Recommendation: **Supabase (source of truth) + Resend or Brevo transactional for order emails + Brevo for marketing**, behind the `CrmProvider` interface so switching to Klaviyo later is an adapter, not a rewrite. No overlapping subscriptions.

## 4. Ramadan / Eid
Landing pages are normal `sections` configs (hero, products, collections) — a `ramadan-2027` homepage variant + `/collections/ramadan-gifts` created in the dashboard; no new code needed beyond a "campaign page" route that renders a named section list (📋). Gifting boxes use `products.kind='gift'` + `metadata` (already in migration 002).

## 5. Founder dashboard (`/admin`, 📋 next build)
Supabase Auth gated by `admins` (`is_admin()` RLS already in 002/003). Modules in build order: (1) Products/variants/prices/stock + image/video upload (`site-media` / `product-images` buckets) → (2) Homepage sections, media slots, announcement, nav, newsletter config (all already stored as `site_content` rows, so this is a form over existing data) → (3) Orders & fulfilment (needs Stripe webhook) → (4) Offers, codes, bundles, gifts → (5) Subscribers, segments, consent log → (6) Campaign composer → (7) Analytics + AI activity log. Design language = this site's tokens (Monzo/Revolut-style lists, sheets, hairlines).

## 6. AI operations (📋 — staged, every agent: official APIs, scoped keys, approval queue, audit log)
Shared plumbing first: `agent_runs` + `agent_actions` tables (who/what/inputs/outputs/approved_by), a human-approval inbox in the dashboard, per-agent spend caps, kill switch.
1. **Founder briefing** (lowest risk, highest value): daily digest of revenue, orders, conversion, stock alerts, abandoned checkouts, ranked recommendations. Read-only.
2. **Content & social**: product captions, carousels, content calendar (Instagram/TikTok), drafts only → approve → schedule via official APIs. Uses real product assets; AI imagery clearly labelled and never presented as the actual product.
3. **Customer growth**: segment insights, campaign drafts, revenue attribution per campaign. Sends only to consented contacts, only after approval.
4. **Supplier intelligence**: research, price/MOQ/delivery comparison table, drafted enquiries sent from the business mailbox only with per-message approval; reply tracking.
5. **Time-saved metric**: each approved agent action logs an estimated minutes-saved.

## 7. Discovery & organic growth
Done: Organization JSON-LD, Product JSON-LD, canonical URLs, sitemap (+ /newsletter), OG image + icons, `noindex` on previews. Next: Product FAQs and buying guides (Jumu'ah / Eid / how to wear a shemagh — written by the founder or approved by them; religious content must be sourced), `Collection` + `FAQPage` schema, a Google Merchant / TikTok Shop product feed route (`/feeds/products.xml`), internal linking blocks. No ranking promises; no engagement manipulation.

## 8. Not started (by design)
Customer accounts/loyalty, giveaways (P3, do not launch), live tracking/analytics, email sending, TikTok Shop, any AI agent beyond the plan above.

---

# v6 — Commerce, revenue & automation (status key: ✅ built & tested · 🧪 built, needs Supabase/Stripe connected to run live · 📐 designed only · ⏳ future)

## Homepage journey (✅)
hero → collections → bestsellers → featured thobe → shop by occasion → reviews (aggregate) → compact trust row → community sign-up → footer. The standalone gold logo, Our Story block and repeated "Worn with Yaqeen / Shop now" band were removed; the mark now appears only in the header, footer and landing/gift pages.

## Community sign-up & incentive
- ✅ Copy/CTA editable in `config.newsletter` (`headline`, `body`, `incentiveBody`, `cta`, `incentive{enabled,approved,percent,label}`). `/community` is a standalone landing page (`/newsletter` redirects).
- ✅ The offer is advertised ONLY when `enabled && approved` **and** codes can be issued (Supabase + Stripe present) — `lib/signup.ts`, `lib/incentive.ts`. Default: OFF.
- ✅ `checkIncentive()` margin gate (price, COGS %, shipping, Stripe fees, owner floor) — the dashboard must call it before `approved` can be ticked. **Owner action: supply real COGS / floor; approve.**
- 🧪 `/api/subscribe` issues a unique, single-use, first-order-only, 30-day Stripe promotion code (`lib/welcome-code.ts`) and shows it on screen. Checkout has `allow_promotion_codes`. No email is sent yet → code is shown once on screen.
- 📐 Double opt-in confirmation + welcome email (Resend or Brevo behind `CrmProvider`), then: restock/early-access alerts, returning-customer offers, referrals (give £/get £, single-use codes), abandoned checkout (needs email captured pre-payment under legitimate interest + unsubscribe), re-engagement at 90 days, win-back. Rule: never auto-enrol customers, suppliers, wholesale contacts, creators or giveaway entrants — each has its own consent.

## Separate pipelines (UK GDPR / PECR)
| Pipeline | Table(s) | Marketing consent | Status |
|---|---|---|---|
| Retail customers | orders (Stripe), customer_events | separate, explicit | 📐 (order sync needs Stripe webhook) |
| Subscribers | subscribers, consent_events, discount_codes | explicit tick, wording stored | 🧪 |
| Wholesale / B2B | wholesale_enquiries | optional separate tick | 🧪 `/partnerships`, `/api/enquiry` |
| Creators | gift_invites, gift_claims | never implied | 🧪 `/gift/[token]` |
| Suppliers | — | never marketing | 📐 |
Lifecycle events (`lib/crm/events.ts`) include wholesale_enquiry, creator_invited, gift_claimed/dispatched/delivered, discount_issued, ramadan_interest.
CRM choice unchanged: Supabase as source of truth + Resend/Brevo via `CrmProvider`; move to Klaviyo (retail flows) or HubSpot (B2B pipeline) only when volume justifies the cost — do not run two.

## Private creator gifting 🧪
`node scripts/create-gift-invite.mjs --label … --handles … --cap 60 --days 30` → one private link (only its SHA-256 is stored). `/gift/[token]`: noindex, no-referrer, single-use (atomic `UPDATE … WHERE status='issued'`), per-invite product allow-list + value cap, expiry, address stored admin-only, claim → dispatched → delivered statuses, "no obligation to post" + #gifted/#ad wording. Never public, never unlimited. ⏳ Dashboard screens to mark dispatched/add tracking, purge addresses after delivery, stock decrement.

## B2B Partnerships 🧪
`/partnerships` ("Better, together.", CTA "Discuss a bulk order"): name, organisation, business email, audience, products, quantity band, delivery date, requirements. No wholesale prices published. Stored in `wholesale_enquiries` (status new→contacted→quoted→won/lost).

## Occasions & Ramadan
- ✅ Collections: The Jumu'ah Edit, Everyday Essentials, Eid Collection — assignment from each product's own copy. ⏳ The Nikah Edit and Give with Intention need products/bundles that don't exist yet (not shown).
- 🧪 `/ramadan` reserve page: colours/categories interest → `product_interest`; never says anything is in stock. Prayer mats remain a product and can become gifts above spend thresholds via `offers` (kind `free_gift`, margin-guarded) — ⏳ not wired into checkout.

## Giveaways / campaigns ⏳ (schema only — nothing activated)
`campaigns` table (`kind: giveaway`, `terms` JSON). Before ever launching one: free-entry route, promoter + prize + closing date + draw method + eligibility in the terms, separate marketing tick (entry ≠ consent), no fake scarcity or countdowns, no paid-entry (UK lottery rules), ASA/CAP code. Owner approves each campaign.

## AI agents 📐 (architecture only — none running)
Supplier Intelligence · B2B Sales · Creator Partnership · Content Creation · Social Media · Customer Retention · Growth Intelligence · Founder Intelligence. Common rules: read-only by default; every outward action (email, post, purchase, discount, gift) is a *draft in an approval queue*; per-agent monthly spend cap; append-only audit log (agent, input, output, approver); no autonomous purchasing, mass outreach or publishing; kill switch in /admin. Suggested build order: Founder Intelligence (daily digest from real orders/enquiries) → Customer Retention → Creator/B2B drafting → rest.

## Founder command centre `/admin` ⏳
Not built. Order: products & stock → orders → enquiries / gift claims queues → content & sections editor → incentive approval (margin check) → analytics. Real data only; Supabase Auth + `admins` allow-list.

## Feeds, SEO & AI-commerce protocols
- ✅ `/feeds/google.xml` (Merchant Center RSS, per-variant, live availability) — prepared, **not submitted**. ✅ sitemap includes new pages; robots blocks `/gift/` and `/api/`. Organization JSON-LD present; product JSON-LD already on product pages.
- 📐 Agentic-commerce protocols (e.g. OpenAI/Stripe Agentic Commerce Protocol, Google Universal Commerce Protocol): **not verified for UK merchants** — do not assume availability. Revisit when Stripe/Google publish UK eligibility; the clean `Product` model + feed means integration should be an adapter, not a rewrite.

## Reviews
✅ Aggregate 4.97 / 32 (Judge.me, from `site.json`) shown prominently. Individual reviews: the live Shopify widget exposed none to scrape, so none are shown. 🧪 Export CSV from Judge.me → `npx tsx scripts/import-judgeme.mjs export.csv` → `data/reviews.json` (verbatim, first name + initial, photos supported, 1–3★ kept). Never hand-written.

---

# v7 — Final craftsmanship & commerce foundations (same status key)

**Built ✅:** Complete the Look (`lib/look.ts`, rules + tests; pairs thobe/kufi/shemagh by type, colour harmony, in-stock only, one-tap "Add both" when every piece has a single option) · Smart bag (exactly one missing-type, one-tap piece) · size guide sheet beside size selector · delivery / dispatch / returns facts under the buy button · free-delivery threshold raised to **£60** (single source `site.json`, enforced in Stripe checkout; UK standard £3.95 below it — **placeholder price, confirm**) · footer social icons (Instagram, TikTok live; YouTube appears once a URL is added) · Ramadan Reserve options (winter thobes, farwas, portable istinja bottles, prayer mats, gifting boxes) · shared `Landing` frame · DESIGN.md · hero loop re-encoded from the 1080p master (H.264 CRF16 + VP9 WebM, mobile portrait).
**Built 🧪 (needs credentials/switches):** consent-aware measurement (`NEXT_PUBLIC_ANALYTICS=on`, migration 005: events, orders, webhook_events, audit_log); `/api/events`.
**Designed 📐:** webhook ingest/retry/dedupe worker, Stripe webhook → `orders`, funnel dashboard (`funnel()` helper exists), coordinated bundles & complimentary-gift thresholds (needs per-product cost), Gift Studio, shoppable videos, referrals.
**Known limits:** Stripe cannot restrict a shipping option to UK addresses, so the UK rate is labelled "UK addresses only" and fulfilment must check it (a Stripe `shipping_cost` callback or per-country rates is the proper fix). Source video is 1080p: a true 4K delivery is not possible and upscaling adds no detail — the master is kept untouched; supply a real 4K original to serve a 4K rendition.
