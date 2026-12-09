# Archive 5: Part 5 and 5b, finance, attribution, AI infrastructure, spend guard (8-9 Dec 2026)

Verbatim archive of the old PROGRESS.md (lines 562-610 at the 9 Dec 2026 commit). Current state is in `PROGRESS.md`; nothing here was reworded.

## Part 5 (8 Dec 2026): Steps 24 to 25, Part 1 of the three-part plan (financial intelligence, AI infrastructure, command centre)
Master plan and standing decisions: `docs/ROADMAP_24_33.md`. Verification levels: **unit** (vitest), **pg** (real local PostgreSQL, `bash scripts/pg-test.sh`), **fixture** (browser against fake API data), **live DB** (read/apply via Supabase), **deployed** (Vercel preview), **external** (real third-party call), **scheduled** (observed cron run).

| # | Item | State | Level |
|---|---|---|---|
| 1 | Expense ledger (`/admin/finance` Expenses, API with audit history, CSV, monthly equivalents, renewals) | built, migration 017 applied | unit + fixture; **not exercised against the live DB with the service role** |
| 2 | Product costs with history snapshots (SKU row beats product row; unknown cost is never zero) | built | unit + fixture |
| 3 | Financial engine (revenue, refunds, COGS, fees, contribution, net operating only when costs complete, cash, inventory value counting only counted stock, planning scenarios) | built | unit (18+) |
| 4 | UTM attribution (5 UTM tags + creator ref, consent-gated, first-touch, tags carried in Stripe metadata, one row per order, refunds net, test excluded, events stored only in production) | built, migration 018 applied | unit + **pg (webhook, 8 parallel deliveries -> 1 row)** + fixture; `docs/ATTRIBUTION.md` |
| 5 | AI layer `src/lib/ai/*`: single `generate()`, verified Anthropic price table, high FX assumption, reserve-then-reconcile through the DB spend guard, retry only 429/5xx/connection, timeout keeps reservation, refund on rejection, fallback only to allowed models and never past a cap, JSON schema validation, untrusted-content wrapper, key from server env only | built | unit (mocked network) + **pg (real guard: 20 concurrent calls never pass the cap)** |
| 6 | Agent registry (`lib/agents/registry.ts`, 15 agents: 13 required + weekly insights + Ramadan), autonomy ceiling 2, prohibited actions, readiness states derived honestly (never "Operational" because a row exists) | built | unit |
| 7 | Spending controls (global/daily/per-agent/per-run/requests/provider caps, allowed models, emergency pause, agent stop), screen at `/admin/agents` | built; defaults all £0 and agents paused | pg + fixture |
| 8 | Durable queue `ai_jobs` (idempotent enqueue, one-winner claim, lease, backoff 5m/20m/80m cap 6h, dead jobs, stale-lease recovery, blocked jobs cancelled not retried, missed-run detection), cron now enqueues then processes | built | **pg (20 racing workers claim 5 jobs once each)**; **not yet run by a real scheduled call** |
| 9 | Approvals bound to the exact action (SHA-256, edit changes hash, revise, reject, batch for low/normal risk only, DB trigger enforces) | built | **pg** + fixture |
| 10 | First model workflow: weekly content plan from the real catalogue (real products only, no prices/hype/dashes, drafts become hashed approvals) | built | pg with a **mocked** provider. **BLOCKED**: no key, no budget approved, no real model call ever made |
| 11 | Cron security: closed without `CRON_SECRET` (503), 401 for any wrong credential, skips preview deployments | built | unit + **deployed** (preview answers 503 "Not configured"; `/api/admin/agents` answers 401 anonymously) |
| 12 | Weekly insights agent | code unchanged. **Live DB check:** every table and column its digest reads exists in the live database (read-only probe); 15 agents, none active, 0 schedules, 0 runs, 0 jobs. **Not run live**: needs you signed in to press Run now (or CRON_SECRET set in production) | live DB (schema only) |
| 13 | VAT monitor | unchanged; GOV.UK thresholds only partly corroborated (see `docs/VAT.md` note) | unit + search snippets |
| 14 | Grouped admin navigation (Overview, Orders, Finance, Growth, Agents, More) | built | fixture |

**Overlap with "Yaqeen Founder Briefing":** that task is not visible to this account's scheduled-task list, so I could not inspect it. The weekly insights email is once a week (dedupe key per ISO week) and goes only to the owner. If your Founder Briefing is daily, keep it for urgent items and treat the weekly insights as the review; if both are weekly, switch one off. Your call.

**Totals at this checkpoint:** vitest 508 pass (+126 pg tests skipped without a database); pg suite 131 pass; admin browser fixture 76/76.

**Blocked, honestly:** real model calls (provider approval + key), scheduled execution (CRON_SECRET + a production deployment), live run of the weekly agent, live-DB use of the new finance/attribution/agents routes with a signed-in admin, data-handling terms of the provider, 2026-27 VAT figures, physical stock count, legal identity and policies, Vercel Pro, live Stripe.

**Founder actions, in order:** (1) approve or change the AI plan in `docs/AI_PROVIDERS.md`; (2) set `CRON_SECRET` per `docs/CRON_SETUP.md` at go-live; (3) sign in, open `/admin/agents`, press Run now on Weekly insights and tell me what it says; (4) enter expenses and product costs in `/admin/finance` so profit becomes real; (5) confirm the 2026-27 VAT threshold on GOV.UK.


## Part 5b: Finalise Part 1, cost optimisation and operational AI (8 Dec 2026)
Checkpoint before: `0dd4402`. Verification levels: **unit** (vitest, 515 pass), **local Postgres** (tests/pg incl. content workflow with a mocked provider, backup round trip), **live schema** (read-only catalogue checks on the Supabase project), **deployed** (earlier: cron answers 401/503 unauthenticated). **No model call has ever been made; no money has been spent; nothing was bought.**
| Item | State |
|---|---|
| Cost principle saved (CLAUDE.md, `docs/COST_PRINCIPLE.md`) | Done |
| Provider verification (terms, prices, IDs, alternatives), `docs/AI_PROVIDERS.md` | Done at search-result level; full data-processing terms still to read by founder |
| Spending limits (£8/£1, Anthropic £4, Content £3/50p/20p, Haiku only) | **Applied live 8 Dec** by a transactional update with row-count assertions and an `audit_log` entry; all agents still paused (Content waits for the key) |
| Content workflow (7-day plan, 3 videos, 3 carousels, education) | Built, deterministic honesty rules, 9 unit + 5 pg tests. Live catalogue today: 14 live products with **no counted stock** (all `showcase`, none may be called available) and 3 coming soon |
| First real model run | **Blocked** on the founder's $5 credit and key (see `docs/AI_PROVIDERS.md`) |
| Value for money (per agent cost, approved outputs, cost per approved output; service register) | Built and tested; shown in `/admin/agents` |
| Infra cost assessment, hosting comparison, scheduler, backup | Written: `docs/INFRA_COSTS.md`, `docs/HOSTING.md`, `docs/CRON_SETUP.md`, `docs/BACKUP.md`; backup round trip verified locally; pg_cron SQL prepared not applied |
| Content production pipeline | Carousel renderer good for text-led slides; reel from existing footage judged not premium (documented) |
| Live Part 1 verification | **Behavioural, on the live database, in rolled-back transactions (8 Dec):** paused agent cannot spend; within caps allowed; per-run 20p cap, agent daily 50p cap, overall daily £1 cap and Anthropic provider cap each refuse the next penny with their own message; emergency pause and per-agent emergency stop refuse; a different paused agent is refused; approval with a wrong hash is refused, with the exact hash accepted, and a decided action or hash cannot be edited; a duplicate scheduled slot is refused. Afterwards: 0 usage rows, 0 jobs, 0 approvals, all agents paused, limits unchanged. **Still not verified:** a real model call, the Weekly Insights run through the app (needs the founder signed in), scheduled execution |
| Content library (migration 019, applied live) | Built: private bucket, rights and approval rules, upload API, `/admin/content-library`, agent reuse with code-level checks, 22 unit + 6 Postgres tests. Browser upload not yet exercised (needs signed-in founder). `docs/CONTENT_LIBRARY.md` |
| Security review | `docs/SECURITY_REVIEW.md`: **`is_admin()` moved to the `private` schema on 9 Dec 2026 (migration `020_private_is_admin`, applied live on the founder's approval)**; SQL identical to the tested file; 76 policies and 129 dependencies unchanged; anonymous, signed-in non-admin and founder boundaries re-verified in a rolled-back transaction; rollback rehearsed; advisors now show only the deferred leaked-password warning; deployed preview `/shop` renders the catalogue and admin API answers 401 without sign-in. Not verified: a real browser magic-link sign-in after the change. Leaked-password protection stays deferred |
| Public repository finding | The GitHub repo is **public**, so the weekly backup workflow (encrypted artifacts) was **deleted**; backups run from the founder's computer with a read-only role (`docs/BACKUP.md`). **9 Dec audit:** no credentials, customer or supplier data, backups or exports ever committed; 0 Actions runs/artifacts; nothing to rotate. Founder wants it private: exact steps and effects in `docs/SECURITY_REVIEW.md` section 3 (owner is a personal account, so Vercel Hobby should still deploy; watch the next deployment; only the founder can change visibility) |
| Hosting | Stay on Vercel; no Pro yet. Railway terms re-checked 9 Dec (`docs/RAILWAY_TRIAL.md`): Hobby $5 minimum, realistic $8 to $15, saving roughly £4 to £9 not a certain £10; trial **not run** (no Railway access from this session; needs the founder's account) |
| Anthropic activation (9 Dec) | **Still blocked:** `ANTHROPIC_API_KEY` is not in Vercel (checked 9 Dec). No model call has been made, so the first Content Agent run, cost record and Weekly Insights live run have **not** happened. Nothing was redeployed (no new commit or env change to deploy) |
| Backups (9 Dec) | MacBook steps, passphrase, two copies, row-count verification command (logic tested on a fake dump), and the storage/auth/private-archive answer added to `docs/BACKUP.md`; not yet run against the real project (needs the founder) |
