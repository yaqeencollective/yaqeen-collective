# Running costs

**Figures here are indicative and written from general knowledge, not from a live check of each provider's price page** (outbound access to those pages was not available from the build environment). Always confirm on the provider's pricing page before you buy. Nothing has been purchased by Claude; no paid service is required to start.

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
