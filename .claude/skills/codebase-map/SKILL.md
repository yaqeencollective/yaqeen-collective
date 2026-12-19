---
name: codebase-map
description: Locate code with a generated, stale-checked index (docs/INDEX.md: routes, exports, data keys, tests) and outline files before reading them. Use for "where is X", "what exports Y", "how does Z work in this repo", onboarding a new session, or before a multi-file change. Also covers writing the zero-dependency generator. Not for repos under about 30 files, and not a call-graph or dependency-graph tool.
---

# Codebase map

Goal: answer "where does X live" with one lookup instead of several greps and whole-file reads. The index is a lookup table read by `grep` or by section. It is never injected into context wholesale. Project facts (routes, directories, scripts) live in `adapters/yaqeen.md`. The generator prompt is below; the output layout is in `references/index-format.md`.

## Use / do not use
- Use: a question about where something lives or what a directory exports; before changing a signature (find callers); at the start of a session in an unfamiliar area.
- Do not use: for exact call graphs ("who calls this", use `git grep -n "name("` and the type checker); for a tiny repo; to answer questions about behaviour (the index points, the code answers).

## Procedure (every use)
1. Stale check first. If `docs/INDEX.md` is missing, or the check command (`npm run index:check` or equivalent) fails, or `git log -1 --format=%H -- <source dirs>` differs from the commit in the index header, regenerate before trusting it. If the index is wrong, fix the generator, never hand-edit the output.
2. Locate: `grep -n "<name>" docs/INDEX.md`. Take the file path and, if listed, the line.
3. Outline before reading: list the shape of the file without bodies, for example `grep -nE "^(export|async function|function|class|interface|type|def |func )" <file>` (adapt to the language). Then Read only the line range you need (`offset` and `limit`).
4. Read a whole file only if it is short (about 150 lines; claude-mem's smart-explore uses about 100 lines for "small", 04-claude-mem.md) or you will change most of it.
5. Before changing a signature or export: grep every caller (`git grep -n "<name>"`), including tests, fixtures, config and string or dynamic references, before deleting anything as unused (ponytail audit rule).
6. Tag what you rely on: "extracted" (read from the code) vs "inferred" (guessed from a name). Verify inferred facts before editing.

## Generator spec (original equivalent prompt)
> Write `scripts/gen-index.mjs` using only Node built-ins (no install, no network). It must: (1) list files with `git ls-files` (3 second timeout; on failure fall back to a depth-6 directory walk; on any error write a short note and exit 0, "fail open"); (2) skip tests, generated, vendored and migration files for the export listing, and always skip secret and private paths (`.env*`, private exports, media masters, backups); (3) write `docs/INDEX.md` with a header (commit hash, file count, fingerprint, "regex not a parser") and these sections: Routes (every route, page, layout and handler file mapped to its URL, with exported HTTP methods), Exports (per directory, file path then export names only, extracted by regex, per-directory character budget, shared folders such as lib, util, components, hooks, services, api listed first), Data and config files (top-level key names only, never values), Migrations (file name and first comment line), Tests (path and first describe or title), Scripts and Docs (first heading); (4) be deterministic: sorted output, no timestamps, so two runs give identical bytes; (5) support `--check`: recompute the fingerprint (hash of `git ls-files -s` over the source directories plus the export lines) and exit non-zero with a one-line reason if the committed index differs; (6) read no file contents beyond what the regexes need, execute none of the project's code, and print no value from data files. Add `npm run index` and `npm run index:check`, and wire the check into the project's health script. Regenerate on demand only, never from a git hook.
Own the regexes: `export (async )?(function|const|class|type|interface|enum) Name` and `export { a, b }` for TypeScript; use the equivalent per language. A regex is not a parser: say so in the header.

## Budgets and limits (choose, then record)
- Source of numbers: ponytail's map used a hard character budget (default 2,000 characters), a 3 second timeout, fail open, and shared folders first (04-ponytail.md). Our index is read on demand rather than injected, so the per-directory budget can be larger; pick one (for example 4,000 characters, general knowledge, unverified) and keep it in the generator constants.
- Revisit a graph tool (tree-sitter based call graph) only if the repo passes roughly 1,000 source files, or a measured run (skill `token-eval`, arm "with index") shows exploration cost dominating. Graphify's own skill text says plain grep is faster for an ordinary-sized repo, and its benchmark (n=6 questions, 1M-line repo) shows an accuracy gain, not a token saving (04-graphify.md).

## Verify it worked
- Run the generator twice; the output bytes are identical.
- Add a new route file, run `--check`: it fails with a one-line reason; regenerate: it passes.
- `grep -n` for a known route and a known export finds the right file; open it and confirm.
- No value from any data file appears in the output; no secret path is listed.
- Wall time is a few seconds; the output size is stated in the header.
- Measure benefit with an A/B (skill `token-eval`, arm "with index" vs "without"): count Greps and Reads before the first edit. Until measured, call it "plausible, not measured".

## Never
- Inject the whole index into every session, or add a hook that regenerates it per tool call or per commit.
- Install hooks or a hosted graph service; send graph queries to a third party; run `install` commands that edit settings or instruction files.
- Hand-edit the generated file, or trust it without the stale check.
- Put secret values, customer data or private paths in the index.
- Treat an inferred fact as an extracted one.

## Sources
- DietrichGebert/ponytail @ ebd8654c2c62, MIT: map technique (budget, timeout, fail open, shared-first); audit rule on unused code (extraction 04-ponytail.md)
- Graphify-Labs/graphify @ 10e7522ede1b, Apache-2.0: query-first read-second, extracted vs inferred tags, outline-first primitive, stale marker; restraint note (04-graphify.md)
- thedotmack/claude-mem @ 19472b6abfe7, Apache-2.0: progressive disclosure, index first fetch on demand (smart-explore, mem-search; 04-claude-mem.md)
- Local synthesis 04-token-engineering-synthesis.md section 3.2 (own proposal, not built, not benchmarked)
