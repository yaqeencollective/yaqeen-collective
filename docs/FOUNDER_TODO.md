# Founder task list (the single list; updated 20 Dec 2026)

Everything else is handled without waiting for you. Items are in priority order; only the first block is needed for the next revenue step. Postponed items stay here until you say you are ready.

## 0. Winter Drop (highest priority; built, waiting on you)
- **Approve applying migration 029** to the live database together with the next deployment (additive; no data changed).
- **Privacy notice, ICO status and contact details** (item 6 below) unlock collection. Confirm the proposed 12 month retention period.
- **Photography** for `/winter-drop` when you have it (the page shows quiet negative space until then).
- Then say when to make the page public and switch collection on. Early access purchases stay off until live Stripe, counted stock and a delivery timeline are verified.
- Reconcile the djellaba catalogue prices (54.99 to 59.99) with the planned standard price 54.99 before launch.
Details: `docs/WINTER_DROP.md`.

## 0b. This week's one-click items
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
