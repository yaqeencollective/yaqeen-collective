# Autonomous operation: audit and controls (31 Dec 2026)

Verification levels: **prod DB** = observed in the production database today; **unit** = automated test only; **not verified** = no evidence.

## Status table

| Feature | Status | Verification | Remaining | Priority |
|---|---|---|---|---|
| Background execution (Vercel cron `/api/cron/agents`, 05:00 to 10:00 and 16:00 UTC hourly) | Working | prod DB: 49 agent runs succeeded, 1 failed, across 12 agents, with job records | Cron health alert if a day has no run | High |
| Agent roster (15 agents; 12 active, 3 paused) | Built; model spend capped (£8/month, £1/day) | prod DB | Several are rules-only drafting agents; revenue, creator, finance and performance outputs need real order and cost data first | High |
| Approvals (hash-bound, one decision per action) | Working | prod DB: 13 approved, 19 rejected, 36 proposed | The 36 waiting proposals need a review session | High |
| Journeys worker (welcome, post-purchase, win-back) | Wired into the cron; all journeys **off** | unit | Switch on in Growth Hub > Emails; needs the rules approved below | High |
| **Automation Controls (new today)**: emergency stop, one-time rule approval, per-journey and per-agent switches, history | Built | unit (7 tests) | Founder to review and approve the rules in Growth Hub > Automation | High |
| **Marketing send gate (new today)**: confirmed contacts only, weekly cap, minimum gap, daily cap, stock, discount and purchase suppression, test addresses | Built and applied to journey proposals; rule-approved proposals stay bound to the exact action hash | unit | Extend to weekly newsletter and restock when those senders are built | High |
| **Resend webhook (new today)**: hard bounces and spam complaints suppress at once | Built | unit (signature, replay window, suppression rules) | **Founder action:** create the webhook in Resend pointing to `https://yaqeencollective.com/api/webhooks/resend` (events: email.bounced, email.complained) and add `RESEND_WEBHOOK_SECRET` in Vercel. It answers 503 until then | High |
| Resend domain | Verified, sending enabled | prod (Resend API) | SPF, DKIM and DMARC records were not independently re-checked here | Medium |
| Email audience | 4 subscribed and confirmed; no bulk send ever made | prod DB | Giveaway entrants and customers are NOT marketing consent and are excluded by the gate | High |
| Orders and revenue | 2 orders, both refunded (founder tests) | prod DB | Reconcile the £4.95 test against Stripe (needs a Stripe read session) and exclude test sessions; revenue is £0 real | High |
| Stock | Product costs and physical counts not entered | not verified | Founder: physical quantities and costs; no estimated stock is used | High |
| WhatsApp tracking | Outbound clicks tracked; follower count is self-reported | prod DB | Never shown as identified individuals | Medium |
| Daily founder briefing | Existing cron briefing | unit | Confirm the 06:00 UK send and the wording against this brief | Medium |
| Weekly report | Existing weekly insights agent (rules, £0) | prod DB | Extend to the Monday sections requested | Medium |
| Weekly editorial import | Working | unit | Use the ChatGPT package each Monday | Medium |
| Creator, sourcing, Ramadan agents | Exist, active, draft-only | prod DB | Need supplier quotes and real figures; no invented data | Medium |
| Creative Studio | Built | not verified in production | Review after the above | Low |

## Permission levels (enforced in `src/lib/automation.ts`)
- **Green**, runs on its own: research, analysis, reports, drafts, supplier comparisons, stock monitoring, dashboards.
- **Amber**, runs only inside the approved rules: marketing emails, journeys, restock messages, early access, content schedules.
- **Red**, always needs the founder: spending, stock purchases, prices, discounts, ad budgets, contracts, commissions, unverified religious claims. Any action the system does not recognise is treated as red.

## Default rules awaiting your one-time approval (Growth Hub > Automation)
Confirmed, subscribed contacts only. At most 2 promotional emails per person in 7 days, at least 3 days apart, across all journeys. At most 50 promotional sends a day. Categories welcome, restock, early access and newsletter. Only in-stock products, no discounts, no sends after a recent purchase. Changing any rule clears the approval until you approve again. The pause button stops all commercial automation immediately; approved emails wait and nothing is lost.

## What is still needed from the founder
1. Create the Resend webhook and add `RESEND_WEBHOOK_SECRET` (see above).
2. Review and approve the rules in Growth Hub > Automation, then switch on journeys.
3. Physical stock quantities and product costs.
4. Business address details if any are missing for legal pages.
5. Approve the remaining proposals in Approvals.
