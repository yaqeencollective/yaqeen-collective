# Founder task list (the single list; updated 20 Dec 2026)

Everything else is handled without waiting for you. Items are in priority order; only the first block is needed for the next revenue step. Postponed items stay here until you say you are ready.

## 0. Winter Collection waitlist (highest priority; implemented, waiting on you)
**Recommended answers in bold; approve or amend.**
1. **Approve the production database migration 029 and the code deployment** (reviewed: no destructive operation; collection stays closed, the page stays hidden, purchases stay off). Also carries the hourly agent wake-up and the Audience screen.
2. Privacy notice, ICO status and business information (needed before collection opens). **Keep 12 months retention.**
3. Approved photography for the page (optional until launch).
4. Set private prices in the dashboard when ready (**44.99 and 54.99 as proposed; not final until you say**).
5. Reconcile the djellaba catalogue prices (54.99 to 59.99) with the 54.99 standard.
## 0b. Decisions (one place; recommended answers)
- **Reject the 19 stale or duplicate content and report approvals; approve the Darussalam draft** (details in the audit).
- **Schedule the six agent workflows** in `/admin/insights` (timetable in `docs/AGENT_SCHEDULE.md`; weekly report first).
- **Email marketing: stay on Resend** (no purchase) for the first campaigns (`docs/EMAIL_PROVIDERS.md`).
- **Creative experiment: up to £25 total** for Runway credits and one month of ElevenLabs to make ONE finished pilot with narration and footage, then cancel (explained in `docs/CREATIVE_STUDIO.md`). Say yes, no or a different figure.
- Describe the three reference Shorts in a line each (I cannot watch video), or paste key frames.
- Confirm Remotion's commercial licence terms on remotion.dev for a business of your size.
- Rotate any credential you showed in a screenshot (I cannot know which); optionally rotate the Vercel protection bypass secret, because one expired bypass token value appeared once in my terminal output on 20 Dec.

## 0c. Previously listed one-click items
- **Schedule the weekly executive report** (Monday 7am, owner-only email, £0) in `/admin/insights`, or tell me to leave it off.
- **Approve outreach addresses** (four, in `docs/OUTREACH_DRAFTS_2026-12.md`).
- **Shopping Festival stand decision** (30 to 31 Jan).
- **Allow supplier records** for the founder-named suppliers (you declined the write; say if you want it later).
- Tell me your existing **shemagh and kufi supplier**.

## A. Decisions and approvals (a line each; no research needed)
1. ~~Push to main~~ Done 22 Dec (merge commit 813c993; backup `backup/main-before-eighth-merge`); International delivery stays OFF.
2. **OK to use three published addresses** for first outreach (`docs/OUTREACH_DRAFTS_2026-12.md`): help@salamoccasions.com, admin@elmschools.co.uk, info@apex-forum.com. Then I queue the drafts for your approval. Nothing is sent by me.
3. **Darussalam UK supplier enquiry draft** in `/admin/outreach`: approve or reject (draft only).
4. Affiliate terms to propose to creators: 10% on goods, 30-day window, product-in-kind first (`docs/COMMERCIAL_PLAN_RAMADAN_2027.md`, section 5). Say yes, or give your figure.

5a. **London Muslim Shopping Festival, 30 to 31 Jan 2027 (ExCeL):** do you want a stand? It needs counted stock, live checkout or an order-by-email process, and a stand fee that the organiser does not publish (their site has Exhibit and Sponsorship pages only). Say if you want me to draft a no-commitment enquiry for the stand price; any booking is your decision within your spending limits. Time-critical (30 to 31 Jan).
5b. Eid on the Square (22 May 2027, free festival, stalls open to retailers): OK for me to draft a stall application email for you to review? Not urgent.

5c. **Your existing shemagh and kufi supplier:** tell me its name (it is not recorded in the repo) so the £90 restock goes to them. The £300 allocation you set is recorded in `docs/BUDGET_300.md`; no order without your approval of each one.
5d. **Pilot film preview:** watch `on-the-go-kit-pilot-preview.mp4` (sent in chat) and tell me what to change; it is a motion and structure preview, not final production quality (see `docs/STORYTELLING.md`).

## B. Needed before the first real order (live Stripe is partly done)
5. **Live Stripe:** you have accessed your live account (recorded 20 Dec). Still outstanding: confirm charges and payouts are enabled; give me the live secret key and the live webhook signing secret by adding them in Vercel Production (never in chat); final live verification with one real order and refund.
6. **Legal details:** contact address, business type, ICO status. Then I set `approved: true` in `data/legal.json`.
7. **Tick prices and shipping Approved** in `/admin/settings`.
8. **Backup and restore test** (`docs/BACKUP.md`; needs your database connection string on your own machine).

## C. Postponed by you until products are in hand
9. Count stock in `/admin/inventory` (uncounted items stay unavailable).
10. Weigh each product as packed (without the outer mailer) and the outer mailer or box once; enter them (`/admin/readiness`, `/admin/settings`).
11. After 9 and 10: final approval of the international configuration (press "Approve all Ready destinations", switch on).
12. Blue Masri kufi photo and price.

## D. Later, not now
13. Customs checks I could not complete (US duties, the EU handling fee, size and compensation limits): I will do what is possible from official pages; anything the pages do not show you will be asked once.
14. Phase 1E (The Yaqeen Gift) terms wording, after the privacy and ICO details in item 6.

## 0d. Waiting list go-live blockers (26 Dec 2026)
1. **Database backup (blocks migration 029 under your condition):** Supabase is on the Free plan, which has no automatic backups. Either run `scripts/backup-db.sh` on your own machine (needs the database password, which I must not see), or tell me in writing that you accept proceeding without one because migration 029 is additive and `waitlist_entries` has 0 rows (rollback: `supabase/rollback/029_rollback.sql`).  UPDATE 26 Dec: you chose to run the backup yourself. Follow `docs/BACKUP_WINDOWS.md`.
2. **Privacy details** (see `docs/WINTER_PRIVACY.md`): address, trading status, ICO fee status, retention confirmation, then set `approved` in `data/legal.json`.
3. After 1 and 2: your exact approval to push to main and to set `COLLECT_CUSTOMER_DATA`.
4. Note: migrations 022 and 023 (acquisition engine tables) are not in the live migration list; say if you want them applied.

## 0e. Work completed 26 Dec for your review (no action unless you want changes)
- Windows backup guide `docs/BACKUP_WINDOWS.md` (your action).
- `docs/MIGRATIONS_022_023.md`, `docs/APPROVALS_REVIEW_2026-12-26.md` (click approve/reject yourself), `docs/REMOTION_LICENCE.md` (free for you), `docs/WINTER_LAUNCH_ASSETS.md`, `docs/AGENT_ACTIVATION_SCHEDULE.md`, email templates `src/lib/campaign-emails.ts` (draft only).

## 0f. 27 Dec 2026: migration 029 applied, main deployed (feebec9)
- Done: backup verified (75 tables); 029 applied (33 columns on waitlist_entries, waitlist_events created, policies intact); main pushed non-force; Production READY. Registration still closed (503), /winter-drop hidden (noindex), admin APIs 401, cron 401 without secret.
- YOUR ACTIONS: (1) Download Supabase Storage > private-exports > shopify/2026-12-06 (7 files, contains customer data: keep offline, do not share). (2) Send the privacy details (`docs/WINTER_PRIVACY.md`). (3) Click through the 22 approvals (`docs/APPROVALS_REVIEW_2026-12-26.md`). (4) Approved djellaba photos. (5) Tell me when to switch on the free workflows.
- The 7 stored Shopify files hold: products and inventory (16 products, 29 variants), customers (19, with consent state), 4 historical orders (GBP 102.44), analytics, discounts/collections, policies/pages/shipping, and a manifest. Products and variants are in the live database (re-seeded catalogue); customers, the 4 orders, consent state and analytics are NOT in the database (1 customer, 1 order there). Keep the files; do not delete them.
