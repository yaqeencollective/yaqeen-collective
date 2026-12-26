# Migrations 022 and 023: what they are, what depends on them, whether they are needed (26 Dec 2026)
Investigation only. Nothing applied. Live check (Supabase migration list, 26 Dec): both are absent; 021 and 024 to 028 are present.

## 022 acquisition engine (additive, `if not exists`, rollback in `021_022_rollback.sql`)
Creates content_items (+versions, approval events), content_metrics, social_connections, creator_contacts, creator_rights, affiliate_terms, commission_entries, gifting_budget, gift_proposals, acquisition_settings, and adds columns to creators and gift_invites. Prerequisites 014, 015, 019, 020 are live.
**Needed for:** the saved content calendar and approvals trail, the publishing queue report, creator CRM, affiliate commission ledger, Ramadan dates setting, gifting budget screens, and persisting Creative Studio weekly packs.
**Not needed for:** the waiting list (029 is independent), checkout, orders, Stripe (creator attribution in `stripe-events.ts` is best-effort and skips silently), the 6 new rules workflows (they read crm_*, suppliers, orders, product_variants, waitlist_entries), international shipping.
**What fails today without it:** admin pages for content calendar, affiliates and acquisition show empty or error; the `social` and `affiliate` and `ramadan` rules agents cannot report meaningfully.
## 023 content rights (7 nullable columns on content_assets, rollback `023_rollback.sql`)
Records exactly what a creator permission covers (repost, edit, website, advertise, expiry). Needed before using any third-party or creator footage in paid or public content. Own footage is unaffected. Depends on 022 only through the creator tables conceptually; it alters content_assets (019, live).
## Recommendation
Apply neither now. Apply 022 then 023 only when we begin the Creative Studio calendar or the creator/affiliate programme, after your database backup, with your explicit approval of the exact apply. Until then the Studio works from files and the approvals queue. Both pass the "additive, no DELETE" rule; I will re-run the real-Postgres tests against them before applying.
