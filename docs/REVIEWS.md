# Yaqeen unified reviews and customer trust system

Added 7 Dec 2026 as a permanent requirement inside Steps 24 to 33 (acquisition, conversion, retention). Goal: no Shopify, Judge.me or other paid review subscription. Uses the existing Supabase, Vercel and Resend. **Nothing here sends an email, calls Google, or costs money yet.**

> **Update 7 Dec 2026 (owner decision): Google Reviews are DEFERRED until further notice.** No further work on Google APIs, Place IDs or Business Profile. The Google sections below are kept as an inactive future enhancement only; the Google buttons stay hidden because `GOOGLE_PLACE_ID` is unset. Migrations 015 and 016 are **applied live**. 29 of the 31 recovered reviews are **published**; 2 are held (see PROGRESS.md Part 4F). The independent product review system and the post-delivery request workflow (M3, M4) are preserved and remain the plan.

Verification levels: unit = pure code tests; pg = real local PostgreSQL; local browser = production build with temporary sample data (restored afterwards); deployed = on the Vercel preview; live = real account. Operational = runs by itself and produces results.

## Milestones
| # | Milestone | State |
|---|---|---|
| M1 | Foundations: migration 016, rating maths, link tokens, request scheduling and suppression, moderation rules, product suggestions, Google link builder | **done** (unit 16 tests; pg 6 tests; **applied live**) |
| M2 | Public experience: `/reviews`, product-page stars and list, home band text, footer link, sitemap | **done** (local browser at 390 and 1440, no console errors; not deployed) |
| M3 | Verified submission: `/review/[token]`, photo upload, spam and rate limits, one review per product per order | not built |
| M4 | Request workflow: runner, Resend template, opt-out page, reminder, delivery-failure handling | not built (scheduling logic exists and is tested; nothing sends) |
| M5 | Founder Reviews dashboard (`/admin/reviews`): moderation, requests, rates, suggestions, replies | partly: the existing People > Reviews tab moderates, now with "Publish all imported reviews" |
| M6 | Google connection (Place ID, then API if approved) | **DEFERRED by the owner**; no further work |
| M7 | AI review intelligence (weekly summary, reply drafts, testimonial candidates) | not built; needs a model and a spend cap |
| M8 | Helpful votes, QR code, review photos in emails, structured data for verified reviews | not built (product JSON-LD already uses only product-specific genuine reviews) |

## Requirement by requirement
| # | Requirement | Dashboard | Backend | Operational | Notes |
|---|---|---|---|---|---|
| 1 | Preserve the 31 historical reviews | People > Reviews, "Publish all imported reviews" | in the live `reviews` table as **pending**, rating, text, date, display name, product handle kept; `verified_purchase` true only where Judge.me said so (1 of 31) | no | not published until you press the button. 6 carry a product handle; the other 25 are store reviews and appear on `/reviews` only. **No photos were in the export.** The 32nd review needs a Judge.me CSV |
| 2 | Google reviews integration | none | `google_place_id` setting, link builder | no | see Google section below |
| 3 | Product-specific Google reviews | none | `review_product_suggestions`, `suggestProducts` (keyword proposals) | no | only proposals; never counted in product ratings; no Google text stored |
| 4 | Premium review experience | `/reviews` with distribution, product, rating and verified filters, expandable text; product stars under title; home band | `statsOf`, `filterReviews` | yes once reviews are published | Google section appears only once a Place ID is set. Helpful votes not built. "Write a review" is by emailed link only (M3) |
| 5 | Independent verified reviews | none yet | tables and one-per-product-per-order index; token hashing | no | submission page and upload are M3 |
| 6 | Automated request workflow | none | `review_settings` (disabled, 3 and 7 days, no delivery guess), `review_requests`, `planRequest`, `nextAction` | **no runner** | confirmed delivery only; an estimate is used only if you set `estimated_delivery_days`, and is labelled |
| 7 | Google review collection | link on `/reviews` once Place ID set | `GOOGLE_INVITE_RULES` (everyone invited, no incentive, no filtering) | no | QR code once the Place ID is known |
| 8 | Branded emails | none | none | no | M4, uses `lib/email-templates.ts` |
| 9 | Founder dashboard | partial (above) | `audit_log` on every moderation | no | |
| 10 | AI review intelligence | none | `ai_agents` registry and approvals exist | no | |
| 11 | SEO and conversion | n/a | product JSON-LD uses only that product's genuine reviews; no store-level review markup | yes | |
| 12 | Security and testing | | pg tests: defaults, uniqueness, token and status checks, restrict on order removal, no public reads, private photo bucket | | |
| 13 | Commercial | | no paid service added | | |

## Fixes made to existing behaviour
- The product page showed the **shop-wide** rating under every product title and labelled every review "Verified buyer". It now shows a rating only from that product's own reviews, and says "Verified purchase" only where the source stated it.
- The home reviews band said "verified customer reviews, Judge.me". It now says "customer reviews" with a link to `/reviews`.

## Google: what was found and what is unverified
Researched 7 Dec 2026. **The sandbox cannot reach developers.google.com, so Google's policy pages were not read directly.** Points below come from search snippets and must be checked against the pages named.

- **The official Yaqeen Collective Google Business Profile could not be found or verified** by web search. Only you can confirm it (signed in at business.google.com). I will not guess a profile.
- **Places API (New), Place Details:** can return rating, total count and up to five reviews with author attribution. Google's policy says Places content must not be pre-fetched, cached or stored except the Place ID, and attribution must be shown. It needs a Google Cloud project with billing and an API key; per-request pricing was not verified. Showing live per page view is the compliant pattern but may cost money per view and cannot show all reviews.
- **Business Profile API (owner access):** the owner can read all reviews and reply. Access is not open: it needs an application ("Application for Basic API Access"), stated to take up to two weeks. A developer forum report says reviews can stay unavailable after approval; unconfirmed. Replying requires the owner's authorisation. Storage rules for review text were not verified.
- **Compliant zero-cost option (what is built):** a "Review us on Google" and "Read our Google reviews" link from the Place ID. No Google content is fetched or stored. Ratings appear only once an API is connected and the terms permit.
- Never scrape Google, never store Google review text, always attribute and link, never mix Google ratings into product ratings, never incentivise or gate invitations.

### Exact actions to connect your Google Business Profile
1. Sign in at business.google.com with the account that owns the Yaqeen Collective profile and confirm it exists and is verified. Tell me its exact name and address on Google.
2. Get the **Place ID**: open Google's "Place ID Finder" (Google Maps Platform documentation), search the business, copy the ID (it looks like `ChIJ...`). Send it to me. Or, in the Business Profile, use "Ask for reviews" and send me the short link.
3. I set `GOOGLE_PLACE_ID` on the preview and apply migration 016 once you approve; the Google buttons then appear on `/reviews`.
4. Optional, for showing the rating and reading reviews: apply for **Business Profile API basic access** (free) from the profile's Google Cloud project, or create a Places API key with billing and a low budget alert. Do this only if you decide the display is worth it; neither is needed for collecting Google reviews.
No purchase is needed for steps 1 to 3.

## Publishing the historical reviews
After migration 016 is applied and this build is deployed: `/admin/people`, Reviews tab, "Publish all imported reviews". It changes only the status of pending Judge.me and Shopify rows and is audit-logged.

## Rules (permanent)
Never write, edit or rate a review. Never show a rating without genuine reviews. Never hold back a review for being critical. Moderation reasons are only those published at `/reviews`. Customer photos stay private until approved. Reminders: one only, never after submission, cancelled, refunded, undelivered or opted-out orders. Service emails only: no promotions, no incentives. Do not enable `requests_enabled` until the workflow is approved and tested.
