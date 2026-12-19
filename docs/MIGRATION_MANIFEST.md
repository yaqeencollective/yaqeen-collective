# Yaqeen Collective — Stage 1 Migration Audit & Manifest

> Historical audit (1 Dec 2026). Product images are no longer on the Shopify CDN and the Stripe/Supabase architecture replaced the "stays in Shopify" rows. Current exit plan: `docs/SHOPIFY_EXIT.md`.

Audited 1 Dec 2026 from the Shopify admin (yaqeen-collective) and the live storefront (yaqeencollective.com, theme: Horizon).

**Status key:** ✅ Captured & verified in repo · 🟡 Captured, needs your decision/fix · 🔵 Stays in Shopify for now (by design) · ⬜ Not yet captured (needs access or export)

## Manifest

| # | Data category | Original source | Proposed destination | Dependencies | Status |
|---|---|---|---|---|---|
| 1 | Products (14 active) | Shopify products | `data/catalogue.json` (snapshot) → Shopify Storefront API live; later Medusa/Supabase | Storefront API token | ✅ 22 automated tests check titles, prices, variants, stock snapshot |
| 2 | Variants & options | Shopify variants | Same as products | — | ✅ Thobe size labels simplified to 54–62 (height now in size guide) |
| 3 | Draft products (2) | Shopify admin | Not migrated | Your decision | 🟡 Red & White / Classic White Saudi Shemagh — 0 stock |
| 4 | Prices & compare-at | Shopify variants | Commerce provider | — | 🟡 An-Nur compare-at £22.49 < £22.99 and Al-Bahiyyah £0.00 — hidden by code, fix in Shopify |
| 5 | Descriptions | Shopify body_html | Structured fields (summary, body, specs, highlights, hadith) in catalogue | — | ✅ Light copy-edits: "Jummah" → "Jumu'ah", An-Nur "white" removed (variants are Cream/Brown) |
| 6 | Product images (22) | cdn.shopify.com | Served from Shopify CDN now → Supabase Storage / Vercel Blob at Stage 3 | Download script run on your machine | 🔵 All originals lack alt text — generated alt text in the new site |
| 7 | Videos | Shopify Files (hero video, 1080p MP4) | Linked from Shopify CDN → own storage later | — | 🔵 |
| 8 | Logo | Shopify Files (PNG) | `/public` once downloaded | — | ⬜ Need high-res/SVG original from you |
| 9 | SKUs | — | Commerce provider | You define format | 🟡 None exist. Suggested: `YQ-SHM-MUK-BLK`, `YQ-THB-WHT-56` |
| 10 | Inventory | Shopify (1 location) | Stays in Shopify; site reads live `availableForSale` | — | 🔵 Weights are all 0g — set them for accurate shipping |
| 11 | Collections (6) | Shopify collections | Catalogue + Shopify | — | 🟡 "Shemaghs" & "Signature Shemaghs" duplicate → merged; new "Prayer Essentials" — create it in Shopify |
| 12 | Navigation | Theme menu | `data/site.json` | — | ✅ Adds Prayer Essentials |
| 13 | Reviews (4.97★, 32) | Judge.me (+ Trustpilot installed, inactive) | Judge.me API/widget on product pages | Judge.me API token | ⬜ Not hard-coded — only genuine reviews via the API |
| 14 | Pages (About, Contact, FAQ, Reviews, Privacy choices) | Shopify pages | `/pages/[slug]` | — | ✅ "Abous Us" typo fixed + redirect |
| 15 | Return & refund policy | Shopify policies | `/pages/returns` | — | ✅ |
| 16 | Shipping policy | Shopify policies | `/pages/shipping` | — | 🟡 Policy said UK only but Shopify ships to 4 markets — site now says international. Confirm |
| 17 | Privacy policy & Terms | Shopify policies | `/pages/privacy`, `/pages/terms` | Your legal review | ⬜ |
| 18 | SEO metadata | Theme defaults | Next.js `generateMetadata`, JSON-LD Product schema, sitemap, robots | — | ✅ Old site had no meta description at all |
| 19 | URLs & redirects | Shopify handles | 308 redirects in `next.config.ts` | Domain cut-over | ✅ Tested: old prayer-mat, Ar-Rawdah, kufi, about, collection URLs |
| 20 | Shipping rates | Shopify Markets: UK (Standard, Express), EU, US/CA, AU | Stays in Shopify checkout | — | 🔵 Free UK over £40 |
| 21 | Payment methods | Shopify Payments (cards, Apple Pay, Google Pay, Klarna, etc.) + PayPal; payouts to Barclays | Stays in Shopify checkout → Stripe Checkout at Stage 4 | — | 🔵 |
| 22 | Customers | Shopify customers | Stays in Shopify; anonymised fixtures only for script dev | GDPR | 🔵 Not copied (by design) |
| 23 | Orders | Shopify orders | Stays in Shopify | — | 🔵 |
| 24 | Analytics & tracking | Meta Pixel on storefront; no GA4 found | Vercel Analytics + GA4 + Meta Pixel/CAPI behind cookie consent | Pixel ID, GA4 property | ⬜ |
| 25 | Email marketing | Klaviyo (active), HubSpot (active), Shopify Forms, Shopify Messaging | Klaviyo signup form + onsite tracking | Klaviyo public key | ⬜ Two CRMs overlap — pick Klaviyo or HubSpot |
| 26 | Automations | Shopify Flow (warning: not compatible with Markets shipping) | Review | — | 🟡 |
| 27 | Other apps | Shopify ChatGPT MCP app, VLG-APP (custom), Trustpilot | Review | — | 🟡 Remove unused apps |
| 28 | Customer journey | Home → collection → product → Shopify cart → checkout | Home → collection → product → bag (Storefront cart) → Shopify checkout | Storefront API | ✅ Built; needs token to go live |

## Current performance (last 30 days)

58 sessions (−25%), 0 orders, £0 sales. The rebuild is focused on trust (reviews near the buy button, clear delivery/returns) and speed.

## Missing functionality on the current site

Meta descriptions, product structured data, alt text, SKUs, product weights, size option on kufis, bundles, a free-delivery progress bar (now built in the bag), and a Prayer Essentials collection.
