# Hosting and database decision (18 Dec 2026)

Answers the founder's cost brief (target about £25 to £30 a month including initial AI). **Nothing was purchased, no plan changed, no DNS touched, the Vercel deployment was not modified.** Prices were read today from each provider's own documentation (Railway, Vercel, Cloudflare, Supabase, Render pages; the sandbox host allowlist was widened for this with your approval). Not re-read: provider checkout pages, which show the final VAT-inclusive total.

## Assumptions used in every figure
USD to GBP at **0.80** (conservative; the real rate is usually a little better). UK VAT **+20%** on every overseas invoice, treated as unrecoverable because Yaqeen is not VAT-registered (a provider may or may not add it; checkout shows it). AI: typical **£2** a month at launch volume, hard cap **£8** a month (your approved global cap, never raised). Resend and Stripe stay on the free/pay-per-use terms already in place (Stripe takes its per-payment fee only).

## What the evidence showed
| Host | Price (official) | Fit for this repository | Verdict |
|---|---|---|---|
| **Vercel Pro** | $20 a month platform fee (1 deploying seat, $20 usage credit), extra seats $20 each, usage beyond credit on demand | Proven (it is where the preview runs). Hobby is non-commercial, so Pro is required to trade | Safe but the dearest fixed cost |
| **Railway Hobby** | $5 a month, includes $5 of usage; RAM $10/GB-month, CPU $20/vCPU-month, egress $0.05/GB; usage billed per minute. The Free plan is $5 of usage, **sleeps when idle, no cron or custom domain on containers, stops when the $5 is used**: not suitable for a shop | A normal Node server. **Measured today**: the production build of this repo (Next 16.4.6) ran 18 page requests plus the image optimiser at **about 212 MB RSS** and answered 200 on every route. At that size RAM is about $2.5 a month; with light CPU and egress the usage stays at or under the included $5, so the bill is **about $5, worst case about $8** | **Strongest alternative.** No explicit commercial-use ban found in Railway's terms and fair-use text; the plan page calls Hobby "for personal projects", so send Railway support one line to confirm commercial trading is allowed before you rely on it |
| **Render** | Web service $7 a month flat for 512 MB, $25 for 2 GB; Free sleeps | Runs a Node server. 512 MB leaves little headroom over the 212 MB measured (image optimiser spikes), 2 GB costs $25 | Viable, no cheaper than Railway, rejected |
| **Cloudflare Workers** | Free plan 10 ms CPU per request (unusable for rendering); Paid $5 a month minimum plus usage, which would be the cheapest bill | **Tested today (local, no account): fails.** The OpenNext adapter (1.21.0, the newest that accepts our Next 16.4.6) builds, then **every server-rendered page hangs** ("Worker's code had hung"); its own warning says Cache Components are not supported yet. Cloudflare now recommends a beta replacement (vinext) whose own compatibility check reports **84% compatible, Cache Components experimental, ViewTransition not animating**, which would break our frozen design | **Rejected for now.** Revisit only when Cloudflare supports Cache Components and view transitions |

## Supabase: is Free enough to launch?
Facts (official): Free is $0 with 500 MB database, 1 GB file storage, 5 GB egress, **paused after 1 week of inactivity, no backups**. Pro is $25 a month (8 GB, 100 GB storage, **daily backups kept 7 days**, never pauses, includes $10 compute credit); point-in-time recovery is a separate $100 a month add-on. Today's real size: **database 15 MB, storage 26 kB**, so size is not a constraint for a long time. (Studio-quality photos are about 1 to 5 MB each; 1 GB holds roughly 300 to 500 until you compress or move to Pro.)

The 16 Dec incident was the project not answering until restored. With real customers the project will not sit idle for a week, but it has **no uptime commitment and no managed backups**. The risks and what limits them:
| Risk | Free-plan mitigation (no cost) |
|---|---|
| Data loss, bad migration | `scripts/backup-db.sh`: encrypted dump, restore proven locally into a second database (8 Dec); run it weekly and before any change. Never in the public repo |
| Brief outage | **Stripe holds payment truth and retries webhooks for days**, so a paid order is not lost; checkout may be unavailable until the project answers. Add a free uptime monitor on the site health route and an email alert |
| Pause | Real traffic plus the daily scheduler call. **No artificial keep-alive**; a quiet pre-launch week is the only exposure, and it is avoided by launching |
| Customer data | RLS on every table, service-role key server only, no customer accounts yet |
**Pro becomes genuinely necessary when ANY of these is true:** (1) you take about one order a day for two weeks (the risk now outweighs £25); (2) the database passes about 350 MB or storage about 700 MB; (3) any outage or pause happens during trading; (4) before you spend on a Ramadan or Eid campaign that drives a traffic peak; (5) you want backups handled for you. Moving to Pro is a button, no code change.

## The three options (monthly, GBP, VAT-inclusive at the assumptions above)
| | A. Cheapest viable | B. Best-value reliable | C. After revenue grows |
|---|---|---|---|
| Web host | Railway Hobby $5 to $8 | Railway Hobby $5 to $8 | Vercel Pro $20 (+ usage) |
| Database | Supabase Free $0 | **Supabase Pro $25** | Supabase Pro $25 |
| Email, Stripe | Free tier | Free tier | Resend Pro $20 only if over 3,000 emails a month |
| Hosting subtotal (USD) | $5 to $8 | $30 to $33 | $45 (to $65 with Resend) |
| **Hosting, GBP incl. VAT** | **£4.80 to £7.70** | **£28.80 to £31.70** | **£43 (to £62)** |
| + AI typical (cap) | +£2 (cap £8) | +£2 (cap £8) | +£2 to £8 |
| **Total typical / worst case** | **about £7 to £10 / £16** | **about £31 to £34 / £40** | **about £45 to £70** |
| Migration effort | About 2 to 3 hours once (see below) | Same, plus one click for Supabase Pro | None from today's preview; later move off Railway |
| Backups | Your weekly encrypted dump | Supabase daily, 7 days, plus your dump | Same as B, add PITR ($100) only with serious volume |
| Main risks | No managed backup, no uptime promise, host is a hobby plan | Slightly above your £30 target | Higher fixed cost than revenue may justify yet |
| Limitations | Product photos served by the Node server (no CDN); fine for UK traffic | Same | Global CDN, better previews |

Without VAT being added, A is about £5 to £6.50 and B about £24 to £27, inside your £25 to £30 target.

## Recommendation: Option A now, with a pre-agreed switch to B
Launch on **Railway Hobby plus Supabase Free** with the weekly encrypted backup and a free uptime alert. At low volume, Stripe being the payment record, an estimated £7 to £10 a month and your limited time argue for the lowest fixed cost; reliability is protected by the backup, Stripe's webhook retries and a **written upgrade trigger** (above). The day a trigger fires, press Supabase Pro and you are on B at about £31 to £34. Option C waits until profit comfortably covers it. This keeps you at a fraction of the £25 Shopify bill while the shop proves itself, and nothing about the design, catalogue, Stripe, Supabase architecture, dashboard or AI work changes.

## Migration to Railway: effort and exact steps
No code change is needed (CRON and the rest work on a Node server). About 2 to 3 hours, mostly waiting.
1. **Trial first, free, isolated** (needs your Railway sign-in; I cannot create accounts): new Railway account (Trial gives $5 once, no card), connect the GitHub repository (private repositories work through the Railway GitHub app), deploy branch `claude/youthful-edison-vkgmg0`. Build `npm ci && npm run build`, start `npm run start -- -p $PORT`, Node 22. The existing Vercel preview and domain are untouched.
2. Variables (names only): the Preview set in `docs/PRODUCTION_ENV_PLAN.md` **plus `VERCEL_ENV=production`** (otherwise analytics refuses events), test Stripe keys, and a Railway-specific `NEXT_PUBLIC_SITE_URL`.
3. Run the pass/fail list in `docs/RAILWAY_TRIAL.md` (journey test, Stripe test purchase against the trial URL with its own test webhook endpoint, Lighthouse). Then tell me; I verify read-only.
4. Scheduler: Supabase `pg_cron` (free, prepared in `supabase/scheduler/pg_cron_agents.sql`, not applied) pointing at the Railway URL. Remove nothing from `vercel.json`; it is simply unused off Vercel.
5. In Railway set a **usage limit and email alert** (about $8) so a traffic spike cannot surprise you; in Supabase turn on spend cap (default on for Pro).
6. Only after the trial passes and you approve: production environment, DNS (keeping Google Workspace and Resend records), live Stripe. Rollback is switching the DNS records back (`docs/DOMAIN_CUTOVER.md`).
Not verified: Railway behaviour under a real deployment, its commercial-use confirmation, deploy from a private repository, the cron call from Supabase, and image delivery speed on Railway. These are what the trial is for.

## What I did not do
No account was created, nothing was deployed to Railway or Cloudflare, no variable was set, no DNS or billing change was made. The Cloudflare tests ran in a throwaway copy under the scratchpad.
