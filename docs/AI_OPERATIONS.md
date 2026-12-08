# AI-powered growth: foundations (Steps 24-25), 7 Dec 2026

**Built (verified on real Postgres, not on live Supabase):** `supabase/migrations/014_ai_operations_foundation.sql` + `tests/pg/ai-ops.test.ts`. **Not built:** any agent, model call, schedule runner, or dashboard screen. **No AI credits or subscriptions were purchased.** Apply 014 to a project only when you decide to start; it changes nothing visible.

## What exists
| Need | Foundation | Guard |
|---|---|---|
| Agent management | `ai_agents` (five planned: content, creators, wholesale, insights, ramadan) | All seeded **paused**, autonomy fixed to `propose_only` by a CHECK |
| Automation scheduling | `ai_schedules` | Disabled by default; nothing executes them yet |
| Founder approval centre | `ai_approvals` | An agent can only insert `proposed`; transitions are one-way (proposed to approved/rejected/expired, approved to executed) enforced by a trigger; a decision needs `decided_by` |
| Workflow activity log | `ai_runs` | Append-only by convention; summary and error length-limited |
| AI operating costs and spend limits | `ai_usage`, `ai_budget`, per-agent caps | A trigger refuses any spend over the **overall or per-agent monthly cap**; caps start at **0**, so nothing can be spent until you raise them; counted per UTC calendar month |
| Marketing attribution | `attribution_touches` (hashed session, source, medium, campaign, creator code, optional order link) | No IP, name or email; admin-only |
| Privacy | RLS: all seven tables admin-only (`is_admin()`), anon revoked | Verified as `anon` and `authenticated` |

## Already in the app and reused (not rebuilt)
Revenue and orders (`orders`, `/admin/orders`), profitability inputs (`launch_items` cost fields, `landedCostPence`), VAT turnover monitor (`/admin/vat`, `sales_ledger`, `historical_orders`), audit trail (`audit_log`), consent gate (`lib/crm/events.ts`), email outbox (drafts, not sends), analytics events (`lib/analytics.ts`, consent-gated, off).

## Historical Shopify baseline
The archive holds orders, customers, discounts and a monthly sales summary (about £102 total sales across three months, so a thin baseline). Loading into `historical_orders` is a later, approved step (`scripts/shopify-import.mjs`, dry run first).

## Rules for any future agent
Acts only through admin API routes or by inserting `proposed` approvals; never holds the service-role key; reads no customer personal data unless you enable it per agent; spend is checked by the database, not by the agent; every run is logged.

## Next, in order (each needs your go-ahead)
1. Apply 014 to production. 2. A read-only **Growth** tab inside `/admin` (approvals queue, spend vs cap, runs) using the existing `withAdmin` pattern. 3. First agent: weekly insights (reads aggregates only). 4. Content drafts for approval. 5. Creator and wholesale prospect lists (public business data only). 6. Ramadan preparation using `/admin/launch`. Model access and its cost cap are decided together, before step 3.

## Update 8 Dec 2026
Superseded in detail by `docs/AI_PROVIDERS.md` (provider, costs, connection steps), `docs/CRON_SETUP.md` (scheduler secret) and `PROGRESS.md` Part 5. Agents are now defined in `src/lib/agents/registry.ts`, run through `generate()` and the queue, and are managed at `/admin/agents`. Still true: nothing spends, sends or posts without the founder; every cap defaults to £0.
