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
