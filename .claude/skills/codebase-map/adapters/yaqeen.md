# Yaqeen adapter for codebase-map

Project-specific facts only. The universal procedure and generator prompt are in `../SKILL.md`.

## State (9 Dec 2026)
- `docs/INDEX.md` does not exist yet and `scripts/gen-index.mjs` is not written (the planned approach, not built, not benchmarked: extraction 04-token-engineering-synthesis.md section 3.2). Until it exists, use `grep -n` plus line-range reads.
- Source tree measured: 257 tracked files under `src/`, 674 tracked files in all. Far below the roughly 1,000 source files at which a graph tool would be reconsidered.

## Generator inputs (Next.js App Router)
- Routes: every `src/app/**/page.tsx`, `route.ts` (list exported HTTP methods), `layout.tsx`, `template.tsx`, one line each with the path as a URL (dynamic segments such as `[handle]` shown as written).
- Exports: `src/lib`, `src/components`, `src/context` (shared folders first). Export names only.
- Data: top-level keys of `data/*.json` (`catalogue.json`, `content.json`, `site.json`, `reviews.json`): key names only, never values. Skip anything under `private-exports/`.
- Migrations: `supabase/migrations/*.sql`, file name plus first comment line. Tests: `tests/*.test.ts`, `tests/e2e/*.cjs`, `tests/pg/*`. Scripts and docs: first heading of each `docs/*.md`.
- Always skip: `.env*`, `private-exports/`, `media-masters/`, `*.sql.gz.enc`, `node_modules/`, `.next*`, `public/media/`.

## Wiring (owner approves edits to these files)
- `package.json` scripts: `index` (`node scripts/gen-index.mjs`) and `index:check` (`node scripts/gen-index.mjs --check`).
- Health: add the check to `npm run health` (`scripts/health-check.mjs`) so a stale index is a visible failure.
- `CLAUDE.md` index table: one line, "Where is X? `grep -n X docs/INDEX.md`". The `CLAUDE.md` edit is an owner decision.
- The index is not imported or `@`-referenced from `CLAUDE.md` (imports do not reduce cost and the file would be loaded every session).

## Project cautions
- The repo is public until the founder changes it: the index must contain no secret, customer, supplier or employer material, which the key-names-only rule and skip list enforce.
- Regenerate on demand only. No git hook, no SessionStart hook other than the existing silent toolkit restore.
- Commercial numbers must not be copied into the index; key names are fine, values are not (`tests/step8.test.ts` guards literals in `src/`).
- Evaluate the benefit as arm C of the token-eval plan (skill `token-eval`, adapter): count Greps and Reads before the first edit, with and without the index.
