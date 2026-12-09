# PROGRESS.md: Yaqeen Collective (current state)

Last updated: 2026-12-09. Branch `claude/youthful-edison-vkgmg0` (preview deployments only; `main` untouched; nothing merged, no DNS change, no live payments, no real customers).
Full history, verbatim: `docs/progress/INDEX.md` (39 sections in 5 archive files). Rollback checkpoints (every commit is one): `docs/progress/01-design-v3-to-toolkit.md`, section "Rollback checkpoints". Rules and index: `CLAUDE.md`; detail: `docs/claude/*`.

Verification levels used everywhere: **unit** (vitest) · **pg** (real local PostgreSQL) · **fixture** (browser against fake data) · **live schema/DB** (read or apply via Supabase) · **deployed** (Vercel preview) · **external** (real third-party call) · **scheduled** (observed cron run) · **real device** · **live**. Never say something "works" beyond the level actually exercised.

## Where things stand (9 Dec 2026)

| Area | State | Level / evidence | Detail |
|---|---|---|---|
| Storefront (Next.js 16, black/white editorial design, search, bag, PDP, collections, gifting, winter, Ramadan) | Built, many rounds of browser, a11y, motion and stress testing | unit + fixture + local browser; preview behind Vercel login | archives 1-3 |
| Commerce: Stripe Checkout, webhook, orders, stock (SQL functions), shipping config, VAT monitor (not VAT-registered) | Built; test-mode purchase verified end to end on the deployed preview (Part 4B-3); purchasing switched **off** | pg + deployed (test mode) | archives 3-4 |
| Founder workspace `/admin` (orders, products, inventory, media, settings, reviews, finance, insights, growth, agents, content library) | Built, all routes behind `withAdmin`; sign-in is magic link | fixture + live schema; a real browser sign-in after migration 020 not yet re-verified | archives 3-5 |
| Supabase (live project), migrations 001-020 applied | `is_admin()` moved to `private` schema 9 Dec (020), rolled-back live tests passed, rollback rehearsed | live DB (rolled back tests) | `docs/SECURITY_REVIEW.md` |
| Email (Resend), sign-in link | Domain and path live; transactional only; no marketing sent | external (sign-in link sent) | archive 4 |
| AI infrastructure: single `generate()`, spend guard, queue, approvals (hash-bound), 15 agents defined, all **paused** | Built and tested; limits applied live (800p/month, 100p/day, Anthropic 400p; Content 300p/50p/20p; Haiku 5.5 only) | unit + pg + live (rolled-back) | archive 5, `docs/ROADMAP_24_33.md` |
| Content agent (weekly pack, honesty rules), content library (migration 019) | Built | unit + pg with a **mocked** provider | archive 5 |
| Reviews, legal drafts, referral credit, attribution | Built; legal text gated by `approved`; reviews only genuine | unit + pg | archives 4-5 |
| CLAUDE.md restructure (9 Dec) | Done: 121-line rulebook + verbatim `docs/claude/*`; `scripts/verify-claude-split.py` proves 304/304 lines kept | script | commit f21702a |
| PROGRESS.md restructure (9 Dec) | Done: this file + verbatim archive; `scripts/verify-split.py` | script | this commit |
| Private AI skills library and research bundle | Written outside this repo (private bundle); skills are **written, not tested** | see bundle `AI_SKILLS_REGISTRY.md` | not in repo except own-authored skills listed below |

Own-authored skills in `.claude/skills/` (written and installed, none passed its TEST.md in a fresh session, so none is called operational): `vet-third-party-skills` (rewritten 9 Dec; grep checklist run once on a planted sample, a defect found and fixed), `security-code-audit`, `token-discipline` (replaces `minimal-change`), `cost-optimisation`, `codebase-map` (index generator tested: deterministic, stale check works), `ecommerce-seo-audit`, `unit-economics-pricing`, `motion-spec-verify`, `outreach-guardrails`. Other skills are staged in the private bundle and copied in only when their work starts. Third-party skills installed and in use: Impeccable, Taste (pinned restore), Emil Kowalski set (see `docs/THIRD_PARTY_SKILLS.md`).

## Blocked, honestly
- **No model call has ever been made, no money spent, nothing bought.** `ANTHROPIC_API_KEY` is not in Vercel (checked 9 Dec): first Content Agent run, cost record, Weekly Insights live run, content-library upload verification all wait on the founder's approved one-off $5 credit and key (`docs/AI_PROVIDERS.md`).
- Scheduled execution (needs `CRON_SECRET` and a production deployment); real scheduled run never observed.
- Physical stock count, product costs, expenses, legal entity and approved policies, 2026-27 VAT figures, Vercel Pro before launch, live Stripe, DNS, Shopify exit: founder decisions.
- Repo is **public** until the founder makes it private (steps: `docs/SECURITY_REVIEW.md` section 3). Backups run from the founder's computer (`docs/BACKUP.md`, not yet run for real).
- Video research: YouTube is blocked from the cloud environment; transcripts come from a separate local session (bundle intake).
- Google Reviews deferred by the owner. Railway trial not run.

## Founder actions, in order
1. Add `ANTHROPIC_API_KEY` (Vercel Preview, branch scope) after the $5 credit; then I redeploy, confirm the provider only after a real request, set Content agent to Active for manual draft-only runs, record tokens and pence.
2. Sign in, `/admin/agents`, Run now on Weekly insights, report what it says.
3. Make the repo private; watch the next Vercel deployment.
4. Run the first backup and a restore test (`docs/BACKUP.md`).
5. Upload genuine vertical footage to the content library.
6. Enter expenses and product costs (`/admin/finance`) so profit is real; do the stock count.
7. Approve or change AI provider plan; confirm VAT threshold on GOV.UK; approve legal drafts when ready.

## Open engineering items (none started unless stated)
- Gift-to-creator link (Step 26/27 gap): migration `021_gift_invite_creator_link.sql` and `--creator` flag written; real PostgreSQL tests pass (6 tests, mutation check proved the delete-behaviour test can fail). **Not applied to the live project (needs founder approval); admin screens do not display it yet.**
- Part 2 (gated on the first genuine model workflow): Content and Creator Discovery agents, Instagram/TikTok content, outreach drafts, gifting links, affiliate, Ramadan campaigns, SEO, Merchant Center feed submission, review requests, retention, email marketing. Task 36 (creators, affiliate codes, Ramadan content plan foundations) folds into this.
- Content Agent claim checks: DONE 9 Dec (unit level, 550 tests pass): spelled-out figures, unsubstantiated superlatives and comparisons, social proof, first-person and people claims, unsourced material and provenance claims are now rejected in `checkEntry` (`src/lib/agents/content-pack.ts`). Never run against a real model reply; the false-positive rate on live output is unknown until the first genuine run. Probe: 17 real catalogue sentences, 1 flagged, because the catalogue copy itself says "best-selling" (founder to confirm that claim is evidenced or reword it).
- Creative intelligence, Yaqeen OS and skill-backbone addendum (9 Dec): planning documents only, nothing built or bought. Repo: `docs/YAQEEN_OS_CONCEPT.md`, `docs/SKILL_BACKBONE_YAQEEN.md` (domain matrix against the 15 registered agents; costs and values "not measured"). Private bundle: coverage matrix, concepts draft, Higgsfield pilot plan (account is free with 10 credits; connector is read-only; credit costs unknown; generation needs the full connector, a credit cap and an amendment of the no-invented-imagery rule). **Gaps: the earlier 35-section creative prompt, screenshots and all transcripts were not available.**
- Creative consolidation (9 Dec, planning and documents only, no production change, nothing generated or bought): imagery rule amended by founder approval to a controlled exception (`docs/CREATIVE_VISION.md` section 3; `CLAUDE.md` and `DIRECTION.md` carry one clause); founder capture list added to `docs/PHOTOGRAPHY_BRIEF.md` (finding: the supplied posters have baked-in logo/calligraphy and some a person, so **no clean product cut-out exists**). Private library: Scroll Craft vetted (MIT, method read, engine code not read, nothing installed), Hairline, OpenMontage (AGPL, ideas only), UI/UX Pro Max, Open Design (app has opt-out telemetry, not installed), Awesome DESIGN.md reviewed; Prompt Motion blocked (not reviewed); Higgsfield catalogue read in full (Kling is present; cost per model still unknown; free plan 10 credits; plan gating exists). **Still missing:** the 35-section creative directive was not attached (`docs/CREATIVE_VISION.md` section 9 awaits it), the SoundHound/Starburst/Elliptic studies, video transcripts. One-generation pilot plan with acceptance criteria prepared; no connector added, no credits spent.
- **Creative reconciliation and cost access (9 Dec 2026, docs only).** The 35-section directive is saved verbatim in `docs/CREATIVE_DIRECTIVE_35.md` and reconciled row by row in `docs/CREATIVE_VISION.md` section 9 (open: mihrab motif vs standing ban, five extra reference sites, Scroll Craft engine code unread). Browser access for SoundHound, Starburst and Elliptic is prepared in section 10, **not applied**. Higgsfield pilot conditions (max 4 credits, five checks) recorded; **nothing generated** (no generation tool in the session, cost unverifiable). `docs/FREE_AND_LOW_COST_ACCESS.md` compares free and low-cost access in three categories; vendor pages were blocked from the sandbox, so Vercel free-credit and Gemini terms are from docs snippets and flagged unverified.
- **Creative A prototype (9 Dec 2026, implemented, locally browser-tested, NOT deployed to production):** isolated noindex routes `/lab`, `/lab/a`, `/lab/b`, `/lab/c` with three distinct hero concepts, Concept A "Unfold" signature (pleated real fabric photo, scroll and pointer driven by CSS variables, zero new dependencies), hiding nav with mega panel, contextual cursor, own mobile composition and reduced-motion layout. Verified at desktop 1440 and mobile 390 plus reduced-motion emulation; issues found and fixed (mobile tag collision, reduced-motion panel clip, `linear` easing rule). Not yet done: keyboard-only pass, contrast measurement, real device, performance comparison, /lab/b and /lab/c state captures. No generation, purchase or storefront change. See `docs/CREATIVE_A_PROTOTYPE.md`.
- Dedicated creative phase (immersive cinematic site) is reserved; do not start before production readiness (`DIRECTION.md`, `docs/claude/design-and-motion.md`).
- Playwright deny rules and Supabase connector scope (project, read-only, feature groups): exact changes, consequences and approvals written in `docs/SECURITY_HARDENING_PROPOSAL.md`; **not applied, awaiting founder approval**.
- `docs/INDEX.md` codebase map: built and committed 9 Dec (`npm run index`, `npm run index:check`).

## Tests at last full run (9 Dec 2026)
Unit: 550 passed, 133 skipped without a database (43 files). Real Postgres: 142 passed on a throwaway cluster (9 Dec, after migration 021 test). Browser suites run against fixture builds; see `CLAUDE.md` for commands.
