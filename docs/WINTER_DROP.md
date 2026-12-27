# The Winter Collection waitlist (campaign key `winter-drop`), revised 26 Dec 2026

**Status: built, tested locally, NOT deployed, NOT live.** Public page hidden on Production, customer-data collection closed, early access purchases off, no email sent automatically, migration 029 not applied to the live database. This is a free interest list, **not a pre-order**.

## Public strategy (changed 26 Dec)
No price, discount, percentage, delivery date or stock figure is published. The page says: The Winter Collection, Moroccan Hooded Djellabas, "Be among the first to experience our upcoming collection", "Register your interest for exclusive introductory pricing and priority access before the public release", "Join the waiting list", "Free to register. No obligation to purchase." No fabric, feature or manufacturing claims. Only approved imagery (`images` in `data/campaigns.json`, empty until supplied; quiet negative space until then).
The introductory price (£44.99 proposed) and standard price (£54.99 proposed) are **private**: they are set in the founder dashboard and are not final until the founder approves them. The shipped file holds no prices at all.

## What exists
| Part | Where |
|---|---|
| Landing page | `/winter-drop` (404 on Production until `public`), black, white, restrained gold, Inter, mobile first, countdown only when dates are confirmed |
| Form | first name, email, height (cm or feet and inches), usual size, colour (Black, Charcoal grey, Navy), optional second colour, separate unticked optional marketing consent with the exact wording "Keep me updated on exclusive offers, new collections, giveaways and early access from Yaqeen." Chest and phone are no longer collected. |
| Consent record | consent flag, exact wording, wording version (`2026-12-26.1`), timestamp, privacy notice version, source, UTM, referral code; history in append-only `waitlist_events` |
| Protections | server-side validation, honeypot, per-IP rate limit, one row per email per campaign, identical answer for repeats, 503 with support address while collection is closed, no payment, no email |
| Unsubscribe and deletion | one-click unsubscribe page and API (token in emails), per-person erase and unsubscribe in the dashboard, retention erase (UPDATE that blanks personal fields; period configurable, 12 months proposed) |
| Launch engine | four states: Coming soon, Register interest, Exclusive pre-orders, Public purchasing; plus start and end dates, introductory and standard prices, early access days, allocation (units), per-customer limit, countdown (only when confirmed), collection-specific eligibility (the campaign product), all edited in the dashboard and stored in `site_content` (`config.campaigns`) without a deployment |
| Early access | private single-use expiring links (hashed), server price, allocation and per-customer limits enforced, atomic claim, webhook marks converted; **cannot work unless state is Exclusive pre-orders AND the separate purchases switch is on AND live Stripe, counted stock and the product exist** |
| Dashboard | `/admin/winter-drop`: launch settings, totals, demand by colour, size, height, source, UTM and referral, inventory scenarios, conversion and revenue (net of refunds, test orders excluded), consent and contact history, no-PII planning export, audited personal-data export, draft early-access emails through the existing outreach gate and approvals (draft only; you send from Gmail) |
| Audience | `/admin/audience`: one customer database with 15 segments (djellaba, premium and lightweight shemaghs, kufis, thobes, prayer mats, Ramadan and Eid gifting, gift boxes, travel, Kit, previous, repeat, wholesale, giveaway with consent) and counts of people who can be emailed. Counts only. |
| Gift-box waitlist | configured in `data/campaigns.json` (`gift-box`, state Coming soon), not open, not public, rejected by the API |

## Migration 029 review (prepared, not applied)
Adds nullable columns to `waitlist_entries`, an append-only `waitlist_events` table, indexes and an admin-only RLS policy. **No destructive operation**: no table, column or data is dropped or deleted. The only `drop` statements are `drop policy if exists` and `drop trigger if exists` on the new table so the file can run twice. Row-level security: enabled on the new table with `private.is_admin()` only and no anon access (revoked); `waitlist_entries` already had RLS with an admin-only policy since migration 007. Tested on real PostgreSQL: constraints, duplicate protection, anon sees and writes nothing, append-only history, erasure scrubs personal fields, re-runnable. Backup: the Supabase project backup readiness is **unverified** (a restore test has never been done; `docs/BACKUP.md`).

## Go-live order (nothing done)
1. Privacy notice, ICO status, business information approved; confirm the 12 month retention.
2. Approve applying migration 029 and deploying.
3. Approved photography into `images`.
4. In the dashboard: set prices (private), keep state Register interest, set the page public; set `COLLECT_CUSTOMER_DATA=on` in Production.
5. Separately, much later: Exclusive pre-orders needs confirmed supplier quantities, checked quality and sizing, reliable delivery estimates, verified live Stripe, cancellation and refund information, and your approval.
