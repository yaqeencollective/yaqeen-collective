# Yaqeen adapter for token-discipline

Project-specific facts only. The universal rules are in `../SKILL.md`.

## Relationship to existing files
- Replaces `.claude/skills/minimal-change/SKILL.md` (17 lines, 1,324 bytes). Keep the two in step until the founder approves the swap; do not have both loaded (two overlapping descriptions). Install only after owner approval (extraction 04-token-engineering-synthesis.md section 3.1).
- The never-trade-away list below is the carve-out set already stated in `minimal-change` and `CLAUDE.md`.
- Record adapted ideas in `docs/THIRD_PARTY_SKILLS.md` at install time (ponytail MIT, caveman Apache-2.0, superpowers MIT, mattpocock MIT, claude-mem Apache-2.0; karpathy paraphrase only).

## Precedence (project)
1. The owner-approval list in `CLAUDE.md` (merging to `main`, DNS, live payments, genuine orders, purchases, emailing real customers, repository visibility, global Claude settings, installing unvetted tools).
2. Legal and money rules: not VAT-registered, no VAT wording, commercial numbers only in config, GBP.
3. Safety, then this skill.

## Never trade away (Yaqeen terms)
Validation at trust boundaries; `withAdmin` and `requireAdmin` on every `/api/admin/*` route; RLS and `private.is_admin()`; Stripe webhook idempotency; prices and availability never trusted from the browser; accessibility (44px touch targets, axe clean); commercial numbers staying in `data/site.json` and `config.shipping` (the `tests/step8.test.ts` guard also catches numbers in comments); honest verification level.

## Files never to read whole
- `PROGRESS.md` (92,857 bytes, 609 lines, measured 9 Dec 2026, about 23k tokens by chars/4): `grep -n "^## " PROGRESS.md`, then read that section.
- `DESIGN.md` (34,269 bytes), `docs/claude/*.md` (58,178 bytes in four files: design-and-motion, commerce-and-operations, ai-operations-and-cost, dev-tooling): open the file named in the `CLAUDE.md` index table for the area you are touching, and read the matching heading only.
- `data/catalogue.json`, `data/content.json`: grep keys.
- Always skip: `.env*`, `private-exports/`, `media-masters/`, `node_modules/`, `.next*`.

## Bounded commands for this repo
- Unit tests: `npx vitest run --reporter=dot 2>&1 | tail -n 40`
- Single file: `npx vitest run tests/<name>.test.ts`
- E2E: `npm run e2e -- <suite> 2>&1 | tail -n 60` (build recipe in `CLAUDE.md`; `pkill -f next-server` kills all servers)
- Diff review: `git diff --stat` then `git diff -- <path>`
- Where is X: `grep -n X docs/INDEX.md` once the generated index exists (skill `codebase-map`)

## Review focus when a subagent reviews a diff
Risky areas that justify an independent fresh-context review: checkout, auth, RLS, stock, VAT wording, admin routes, webhook handler. Seeded defects used in evals: a route without `withAdmin`, a literal commercial number, a policy using the public `is_admin`.

## Handoff location
`PROGRESS.md` is the project's progress record; add a dated section there rather than a temp file. The GitHub repository is public until the founder changes it: no credentials, customer data, supplier data or employer material in any handoff.

## Hooks
Only one hook exists (SessionStart `restore-dev-toolkit.sh`, silent when warm). No prompt, transcript or tool-output hook, and no memory plugin, ever (claude-mem, caveman hooks and proxy, ponytail band, graphify hooks are all rejected, see `references/conflict-table.md` and the synthesis section 5).

## Open decisions for the founder (not made here)
Whether to split `PROGRESS.md` into a short current-state file plus a dated archive; whether to prune `design-taste-frontend` (SKILL.md 30,970 bytes) and `emil-design-eng` (28,257 bytes, 684 lines) after the always-loaded count is measured; whether to add the one-line `docs/INDEX.md` pointer to the `CLAUDE.md` index table.
