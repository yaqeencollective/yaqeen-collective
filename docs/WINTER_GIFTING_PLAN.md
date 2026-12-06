# Winter collection and Build Your Own Gift Box: audit and plan (Dec 2026)

## 1. Audit: what exists, what does not

| Area | Finding | Consequence |
|---|---|---|
| Catalogue | `data/catalogue.json` (local) and `adapters/supabase.ts`; products have variants, `availableForSale`, tags. No lifecycle concept: "not available" always reads as "sold out". | New availability states need a derived layer; a product that has never launched must never read "Sold out". |
| Inventory | `product_variants.inventory_quantity` (null = untracked) is read only. Nothing decrements it. No reservation. | Shared-SKU stock, reservation and commit logic must be built (SQL, atomic). |
| Orders | `orders` table exists (005) but no code writes it; no Stripe webhook. Checkout (`/api/checkout`) re-prices from the catalogue and has no stock check beyond `availableForSale`. | Bundle order storage must be designed; commit happens in a webhook that does not exist yet. |
| Interest / waiting list | `product_interest (email, campaign, interests[])`, `/ramadan` + `/api/interest`, consent kept separate in `subscribers` + `consent_events`. Answers 503 without Supabase. | Reuse the consent pattern. The table cannot hold colour, size, gift selections or per-product interest, so a richer table is needed. |
| Email | **None.** Nothing sends email anywhere (PRODUCT.md, CLAUDE.md). | "Connected to existing email infrastructure" is not possible as written. Plan: provider-neutral adapter + `email_outbox`, sending only when the owner supplies a key. Never claim an email was sent when it was not. |
| Admin | **None.** `admins` allow-list and `is_admin()` exist (002); no `/admin` UI. | The Ramadan Launch section needs an admin shell (auth, guards) built first. |
| Gifting | `/gift/[token]` private creator claims; `occasions.ts` hides unvalidated gifts. No bundles, no configurator. | New `/gifts` routes. The private claim flow is untouched. |
| Photography | No djellaba, Quran, prayer-mat or gift-box imagery exists in the repo. Catalogue photos are branded posters. `media-roles` and `home.*` slots exist. | **No concept photography was supplied to me.** Slots and a "Concept preview" frame are built; until files arrive the slots render plain dark placeholders. Nothing is generated or invented. |
| Supabase | Never exercised against a live project. | SQL is tested in real Postgres (PGlite) locally, not on Supabase. Live verification is a launch blocker already listed in `docs/LAUNCH.md`. |

## 2. Decisions taken (all reversible, listed for approval in PROGRESS.md)

1. **Purchasing stays off.** Every new product is `coming_soon`; the gift box and every bundle path is gated by an explicit `purchasable` flag that defaults to false and is enforced server-side. Nothing in this work accepts payment for an upcoming product.
2. **Availability is derived, not stored.** `lib/availability.ts` computes Coming Soon / Launching Soon / In Stock / Low Stock / Sold Out / Pre-order from lifecycle, stock, threshold and an explicit pre-order switch. Sold Out is only reachable from `live`.
3. **Shared SKU inventory.** A gift box has no stock per combination. A bundle expands to component variant ids; demand is merged with individually bagged lines before validation and reservation, so a shemagh bought alone or in a box draws on the same SKU.
4. **Atomic stock in SQL.** `reserve_stock`, `commit_reservation`, `release_reservation` lock variant rows in id order (no deadlocks), hold stock for a TTL, and are idempotent. Checkout holds carry the full re-priced cart (components, variants, quantities, message) so the webhook can store it with the order.
5. **Capacity is data.** Each box has `capacity_units`; each component has `pack_units`; category limits (e.g. one Quran) are rules. Seed values are **provisional until real samples are measured** and the dashboard says so.
6. **Savings are computed, never asserted.** Bundle saving = sum of individual prices minus bundle price, from configured rules. Defaults are zero, so the UI shows no saving until the owner sets one.
7. **Presets are data** (`gift_presets`), edited in the dashboard; local fallback `data/gifts.json`.
8. **Admin auth** uses Supabase Auth: the browser holds the session, API routes verify the bearer token and the `admins` allow-list server-side. No admin data is rendered without that check.

## 3. Stages

1. Availability states, gift domain logic (pricing, savings, capacity, demand merge, validation), waiting-list validation, with unit tests.
2. Migration `007` (waiting list, gift tables, reservations, checkout holds, order bundles, launch planning) with PGlite tests of the stock functions.
3. Coming-soon catalogue entries; availability across cards, product page, search, Google feed, JSON-LD; waiting-list API and forms; email adapter and outbox.
4. `/winter` landing, `/gifts` landing, `/gifts/build` configurator, presets, bag line for bundles, server bundle validation (purchasing gated).
5. Admin: Ramadan Launch (waiting list view/filter/export, demand, launch items, budget, presets/boxes, availability switches).
6. Photography slots, browser regression, accessibility, Lighthouse, docs, `PROGRESS.md`.

## 4. Out of scope here (stays in `docs/LAUNCH.md`)

Live Supabase and Stripe, a full product CRUD dashboard, supplier ordering, the real email provider account, legal pages, and the real photographs. These are named so nothing is implied to be done.
