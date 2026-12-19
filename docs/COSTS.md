# Running costs

**Refreshed 7 Dec 2026 (Part 4C, web search of provider pages):** Supabase Free allows 2 projects, 500 MB each, pauses after 1 week of inactivity, no backups. Supabase Pro is $25/month (7-day daily backups, $10 compute credit); each extra project is about $10/month of compute. Vercel Pro $20 (Hobby is non-commercial). Resend Free: 3,000 emails/month, 100/day, **3 domains** (earlier note of one domain was out of date); Pro $20 for 50,000. **A separate production Supabase project:** free (a second free project) is feasible for launch but has no backups and pauses if idle for a week, so it is only suitable if traffic is steady; the safe path is one Pro project for production ($25) with the current free project kept as preview, about $45 (roughly £34-36) a month in total, or about $55 if both projects are on Pro. Minimum commercially compliant: about $20 (roughly £15-16). Shopify today: about £25. **No paid resource was created.**

**Updated 6 Dec 2026 (Part 4B).** Figures marked **confirmed** were returned by a web search of the provider's own pricing/documentation pages on that date (the build container cannot open those sites directly, so this is a search snapshot, not a live read of the price page). Figures marked **assumption** are not confirmed. Always check the live pricing page before you buy. Nothing has been purchased by Claude; no paid service is required to start.

### Confirmed vs assumed (6 Dec 2026)
| Item | Status | Figure |
|---|---|---|
| Vercel Hobby: non-commercial use only; commercial use needs Pro or Enterprise | **confirmed** (Vercel fair-use guidelines) | n/a |
| Vercel Pro | **confirmed** | $20/month platform fee, 1 deploying seat and $20 usage credit included; further usage billed on demand. Extra-seat price on standard Pro **not confirmed** |
| Supabase Free | **confirmed** (sources agree; exact limits vary by source) | 500 MB database, 1 GB file storage, 5 GB egress, 2 active projects, **paused after 1 week of inactivity, no automatic backups, no point-in-time recovery** |
| Supabase Pro | **confirmed** | $25/month, projects do not pause, daily backups kept 7 days. Whether additional projects cost extra: **not confirmed** (one third-party source says $10/month each) |
| Resend Free | **confirmed** (Resend pricing docs and reviews) | $0, 3,000 emails/month, **100/day cap**, one verified domain |
| Resend Pro | **confirmed, tier details vary by source** | from $20/month for 50,000 emails, no daily cap |
| Stripe UK standard cards | **confirmed** | 1.5% + 20p |
| Stripe EU cards | **confirmed** (localised page) | 2.5% + 20p |
| Stripe currency conversion | **confirmed** | +2% if conversion is needed |
| Revolut Pay via Stripe | **confirmed** (search snapshot) | 1.5% + 20p, +2% if conversion is needed (not here: GBP only) |
| Klarna via Stripe (UK) | **confirmed** (search snapshot); **switched off** | 4.99% + 35p |
| Stripe Link UK fee | **not found** | assume the card rate; check the live page |
| Irrecoverable VAT while not VAT-registered | **fact of the rules, not a price** | supplier and import VAT cannot be reclaimed, so it is a product cost; enter it per unit in the launch purchasing screen (`docs/VAT.md`) |
| Stripe UK international (non-EEA) card rate | **not confirmed** | check the live UK page |
| Shopify current plan | **assumption** | about £25/month (your figure); apps are extra and unknown |
| USD to GBP | **assumption** | roughly £0.75-0.80 per $1; use your bank rate |

### Total monthly running cost (estimate, before Stripe's per-sale fee)
| Scenario | Vercel | Supabase | Resend | Domain / Workspace | Approx. total |
|---|---|---|---|---|---|
| **Minimum compliant launch** | Pro $20 | Free $0 | Free $0 | already paid | **about $20 (roughly £15-16)** |
| **Recommended for real orders** | Pro $20 | Pro $25 | Free $0 | already paid | **about $45 (roughly £34-36)** |
| Pre-launch and staging only | Hobby $0 (no customers, non-commercial testing) | Free $0 | Free $0 | already paid | $0 |

**Honest read:** the cheapest *compliant* setup is about £15-16/month, so the saving against a £25 Shopify plan is roughly £9/month, before apps you can drop. The *recommended* setup with managed Supabase backups costs about the same as, or more than, the Shopify plan you are leaving. The saving is real mainly if Shopify apps are cancelled, and the case for the rebuild is control and the growth engine, not the hosting bill. A middle path: start on Supabase Free, keep your own `pg_dump` backups off GitHub (weekly, scheduled), and upgrade to Pro at your first sustained order flow. Free-tier risks: no automatic backups and projects pause after a week with no activity (a trading shop is not inactive, but a quiet staging project will pause).

### Email volume note
Resend Free allows 100 emails/day. Each order sends a confirmation and an alert to you, and each contact message sends an acknowledgement and an alert, so roughly 40-50 orders in one day would reach the cap and the rest would wait in the outbox as `failed`/`queued`. That is fine for a first launch; plan the $20 tier before a campaign day (Ramadan launch).

### Hosting alternatives
No alternative host was evaluated to a verified conclusion. Staying on Vercel is the lowest-risk path: the site uses Next.js 16 Cache Components and `ViewTransition`, and moving host means re-proving all of that. Whether another host's free tier permits commercial use, and whether it supports this app unchanged, would need its own check; do not migrate for a saving of about $20/month without that.

## The stack and what each part costs

| Service | Role | Free tier | When the free tier is not enough | Notes |
|---|---|---|---|---|
| **Vercel** | Hosting, builds, previews | Hobby plan. **Hobby is for non-commercial use**; a shop taking payments should be on Pro | Pro is per team member per month (about $20 at time of writing) | The one cost most likely to be required at launch. Check Vercel's fair-use terms |
| **Supabase** | Database, auth, storage | Free project (500 MB database, 1 GB storage; projects pause after a week of inactivity; **no automatic backups**) | Pro (about $25/month per project) adds daily backups, no pausing, larger limits | Pro is recommended for a live shop because of backups and the pause behaviour |
| **Stripe** | Card payments | No monthly fee | Per transaction: for UK cards roughly 1.5% + 20p (standard), higher for EEA/international/premium cards | Fees are deducted from payouts. Compare with Shopify Payments rates you pay today |
| **Resend** (transactional email) | Order and contact emails | Free tier (about 3,000 emails/month, daily cap, one domain) | Paid tiers start around $20/month | See evaluation below |
| **Google Workspace** | `@yaqeencollective.com` mailboxes | already paid | already paid | Unchanged |
| **Domain** | `yaqeencollective.com` | already paid | already paid | Unchanged. Do not transfer as part of this work |
| **GitHub** | Source | Free | n/a | Already in use |
| **Shopify** | Old shop | n/a | Renewal mid-December | The cost this work is designed to stop |
| Courier labels, packaging | Fulfilment | n/a | per parcel | Not a platform cost; see shipping settings |

### Minimum viable monthly cost at launch

Roughly: Vercel Pro + Supabase (free until you want backups, then Pro) + Resend free + Stripe per-sale fees. That is typically **about $20 to $45 a month plus per-sale card fees**, compared with a Shopify plan plus apps (Klaviyo, Judge.me, HubSpot and others are separate subscriptions). Verify each number before committing; do not rely on this table for budgeting.

## Is Resend still the best choice? (evaluation)

| Option | For | Against |
|---|---|---|
| **Resend** (current adapter) | Simple REST API, good deliverability reputation, free tier fits launch volume, domain verification (DKIM) is clear, the adapter is ~40 lines with no SDK dependency | Young provider; free tier daily cap; marketing tooling is minimal (we keep marketing in our own tables anyway) |
| **Brevo** | Free tier with higher daily allowance, also does newsletters and SMS | More complex; adverts/branding rules on lower tiers; two products in one |
| **Postmark** | Excellent transactional deliverability and support | No real free tier beyond a trial; paid from day one |
| **Amazon SES** | Cheapest at scale | Setup is heavier (sandbox exit, IAM), no dashboard comfort for a founder |
| **Google Workspace SMTP** | No new vendor | Sending limits, poor fit for automated mail, risks the main mailbox's reputation |

**Decision: keep Resend.** It is the lowest-effort, lowest-cost path that is production appropriate for the expected volume, the adapter is provider-neutral (`src/lib/email.ts`), and replacing it later is a single function. Revisit if volume exceeds the free tier or if deliverability problems show in the dashboard outbox. Nothing is sent until `RESEND_API_KEY` and `EMAIL_FROM` are both set, and only to real addresses in a real order; tests use reserved `.invalid` addresses.

Marketing email (campaigns) is **not** built and not required to launch. When wanted, evaluate then; do not add a second sender now.

## What is deliberately not needed

- A paid CMS, a paid review app (genuine reviews are imported into our table), a paid analytics tool (consent-gated first-party events), a paid search service (instant search is local), a paid CDN (Vercel's), Redis (rate limits are in Postgres).
- No agent or AI service subscription is required by the platform today. The "AI business OS" is architecture only (see `docs/OPERATIONS.md`).

## Decision log for the owner

| Decision | Recommendation | Cost impact |
|---|---|---|
| Vercel plan | Pro before taking real orders (Hobby is non-commercial) | + about $20/month |
| Supabase plan | Free for staging; Pro for production once real orders exist (backups) | + about $25/month |
| Email provider | Resend free tier, upgrade only if needed | £0 |
| Stripe | Test mode now; live when launching | per-sale fees |
| Shopify | Pause or cancel after Gate A (see `SHOPIFY_EXIT.md`) | saves the Shopify plan and app fees |

## Part 2A additions (11 Dec 2026)
No new recurring cost. The content calendar, creator CRM, affiliate ledger, gifting economics, carousel renderer and video script run on the existing stack, Inter (open licence) and local ffmpeg. Not bought and not approved: Higgsfield generation, Instagram/TikTok API work (free to apply but costs review time), any creator tool, scheduler, CRM or sponsorship. Any podcast sponsorship or paid creator fee is a founder commercial decision and belongs in the expenses ledger.
