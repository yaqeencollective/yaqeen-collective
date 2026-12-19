# Operations: monitoring, recovery and the road to an AI business OS

How to keep the shop healthy once it takes orders, using only free tools. Setup of accounts is in `docs/FOUNDER_SETUP.md`; database detail is in `docs/DATABASE.md`.

## 1. The health check (`npm run health`)

One command, read-only, no paid service. Exit code 1 means at least one **error**; warnings are things to look at.

| Layer | Needs | Checks |
|---|---|---|
| Repository and data | nothing | Product images present and byte-identical to their recorded sha256; no Shopify CDN reference served; no hard-coded delivery estimate or overseas claim; welcome incentive off unless approved; no env files, customer exports or secret-shaped values tracked; migrations contiguous |
| Database | `NEXT_PUBLIC_SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` **in your shell** | `inventory_integrity()` (negative stock, reservations above stock, stale holds, paid orders without items, orders flagged for review, sellable variants with no stock count or SKU); webhook events failed/dead/unprocessed; paid orders unshipped over 72 h; emails failed or queued over 1 h; unanswered contact messages over 48 h; at least one admin exists |
| Deployed site | `--url https://…` | Key pages answer 200; preview is noindex and production is indexable; admin API rejects anonymous calls; webhook rejects an unsigned request; checkout refuses an unknown variant |

`npm run health -- --json` prints machine-readable output for a scheduled job. A run **without** database credentials says so explicitly: it is not a statement that orders are healthy.

### Free scheduled monitoring (pick one; none is enabled yet)

1. **GitHub Actions cron** (free for this repo's usage): a scheduled workflow runs `npm ci && npm run health -- --url https://yaqeencollective.com --json` daily. Put the Supabase URL and service-role key in **GitHub → Settings → Secrets and variables → Actions** (encrypted), not in the file. A failed run emails the repository owner by default. Not added to the repo yet: it needs your secrets and your say-so, and a workflow file is a public statement of what you run.
2. **Free uptime pinger** (e.g. UptimeRobot free tier or a similar service) on the home page and `/api/stripe/webhook` (expect 400/503, not a timeout). Verify the current free limits before relying on it.
3. **Stripe's own alerts**: Stripe Dashboard → Developers → Webhooks shows failed deliveries and emails you if an endpoint keeps failing.
4. **Vercel**: Project → Settings → Notifications for failed deployments; the Runtime Logs show the structured `logEvent` lines (`webhook.failed`, `webhook.duplicate`, `hold.released`, …).

## 2. Webhook failure and retry

- Stripe retries a failed webhook delivery automatically (for days, with backoff). Our handler is **idempotent**: orders are unique on the Stripe session id, `claim_webhook_event` returns `new`, `retry` or `duplicate`, and the confirmation email has a dedupe key. A replay can never create a second order, take stock twice or send a second confirmation.
- If our handler fails, the route answers **500**, so Stripe retries. After 8 attempts our own record flips to `dead`; the health check reports failed/dead events. To reprocess: Stripe Dashboard → the event → **Resend**.
- Paid but not reconciled (rare): the order is created with `needs_review` and the dashboard shows why (oversold, amount mismatch, shipping mismatch, shipping country). An alert goes to `ADMIN_ALERT_EMAIL`. Resolve in `/admin/orders`; if the item is truly unavailable, refund in Stripe (the `charge.refunded` event updates the order).
- An abandoned checkout releases its stock hold when Stripe sends `checkout.session.expired` (sessions expire at 31 minutes; holds last 45 so a late payment still has its stock).

## 3. Test-mode run (do this before live keys)

1. Preview site with Stripe **test** keys and the webhook secret for that endpoint.
2. Add a low-priced item to the bag, check out with `4242 4242 4242 4242`, a **test email you control**, a UK address.
3. Confirm: success page; order appears in `/admin/orders` as paid; stock fell by the quantity; confirmation email arrives (if email configured); health check clean.
4. Stripe → Developers → Events → resend `checkout.session.completed`. Confirm **no second order, no second stock decrement, no second email**.
5. Buy more than the stock you have recorded: checkout must refuse (409).
6. Use `4000 0000 0000 9995` (declined) and abandon a checkout: no order created; hold released within the expiry window.
7. Refund the test payment in Stripe: order shows refunded.
8. Only then consider live keys.

## 4. Backups and recovery

See `docs/DATABASE.md`. Minimum: monthly `pg_dump` on the free tier, daily backups on Pro. Recovery drill once before launch: restore a dump into the staging project and run `npm run health` against it.

## 5. Incident quick-reference

| Symptom | First look |
|---|---|
| Customer says paid, no email | `/admin/orders` (order exists?) → email outbox status in `/admin` → Resend dashboard |
| Stock looks wrong | `select * from inventory_integrity();` and the stock ledger in `/admin/inventory` (every change is recorded with actor and reason) |
| Checkout "not available" | Missing `STRIPE_SECRET_KEY` or Supabase credentials in the Vercel environment (the site answers 503 honestly rather than guessing) |
| Many 429s on forms | Rate limit working as intended; adjust in the route if a real event triggers it |
| Preview indexed by search engines | It must not be: `npm run health -- --url <preview>` flags it |

## 6. Foundations for a future AI business OS (architecture only; no agent exists)

Nothing here sends, publishes, buys or changes data autonomously, and nothing in the repository calls an AI service.

| Foundation | Where | What it gives a future agent |
|---|---|---|
| **One read model of the business** | `inventory_integrity()`, the dashboard overview route (`/api/admin/overview`), `npm run health -- --json` | Machine-readable state: what is broken, what needs a person |
| **Event log** | `webhook_events`, `audit_log`, `customer_events`, stock ledger (`inventory_adjustments`) | Every change has an actor, reason and time: replayable, explainable |
| **Idempotent writes only through functions** | `adjust_inventory`, `commit_checkout`, `record_refund`, `set_fulfilment` | An agent can propose an action; the database enforces the rules |
| **Approval boundary** | `requireAdmin` + `audit()` on every `/api/admin/*` write; consent gate in `lib/crm/events.ts`; purchasing master switches | Agents must act through the same admin API as the owner and be audited, and must never hold the service-role key |
| **Drafts, not sends** | Email outbox (`queued`), gift/waiting-list flows, roadmap in `docs/INTEGRATIONS.md` "Agents" | Content/retention/B2B agents write drafts to a queue the owner approves |
| **Privacy rules** | PII never leaves the project unless the owner enables per agent (INTEGRATIONS.md); gift addresses purge | Safe default for any model integration |

Build order when wanted (unchanged from `docs/INTEGRATIONS.md`): Founder digest (daily summary built from the health JSON, delivered as an email draft) → Retention → Creator/B2B drafting → Content → Supplier → Growth. Each with read-only scopes, monthly spend cap, kill switch, and no autonomous sending, publishing or purchasing. **Do not start any of these before there are genuine orders to learn from.**


## 7. Scheduled agents (the weekly report) and how to switch them on
Built 7 Dec 2026 (Steps 24 and 25). **Verification: unit tests, real local Postgres for the row shapes, fixture browser for the screen. Not yet run against the live database, and the cron has not fired.**

- **What runs:** the "Weekly insights" agent. It uses fixed rules on your own data (orders to pack, flagged orders, messages, trade enquiries, held reviews, plan tasks due or overdue, uncounted stock, VAT threshold, creators, AI spend) and writes a short to-do list. No model, no cost. It files a `report` in the approval queue (Insights > "Waiting for your approval", press "Mark read") and, on a schedule, emails it to `ADMIN_ALERT_EMAIL` (default: the support address). It never contacts a customer, posts, or pays anyone.
- **Switch on (your three steps):** (1) in Vercel add an environment variable `CRON_SECRET` (any long random string) for Production and Preview, then redeploy; (2) in Insights press the agent's **Off** button to turn it **On**; (3) press **Run every Monday**. Use **Run now** any time to see a report immediately.
- **How it fires:** `vercel.json` wakes `/api/cron/agents` daily at 06:00 UTC (Hobby plan: once a day is the limit and is enough). The route answers 503 without `CRON_SECRET` and 401 to anyone without it. A schedule runs once per slot; if a wake-up is missed it catches up the next day. The email is idempotent per week.
- **Model agents** (content drafts, creator outreach, wholesale prospects, Ramadan planning) are labelled "Needs an AI model" and refuse to run. They need a model provider key and a spend cap you approve; the database already blocks any spend while the cap is £0.
