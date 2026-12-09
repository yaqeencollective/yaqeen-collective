# INDEX.md layout and generator details

Load when writing or debugging the generator. Origin: extraction 04-token-engineering-synthesis.md section 3.2, with technique from ponytail's map (04-ponytail.md) and Graphify's outline primitive (04-graphify.md).

## Layout

```
# Codebase index (generated, do not edit)
commit: <full hash>   files: <n>   fingerprint: <hash>   extraction: regex, not a parser
regenerate: npm run index    check: npm run index:check

## Routes
/path                         route.ts          GET POST
/path                         page.tsx
## Exports   (names only; budget per directory)
src/lib/                      (shared first)
  file.ts                     exportA, exportB, TypeC
## Data and config (key names only)
data/x.json                   key1, key2, key3
## Migrations
NNN_name.sql                  first comment line
## Tests
tests/name.test.ts            first describe or title
## Scripts
scripts/name.mjs              first comment line
## Docs
docs/NAME.md                  first heading
```

## Rules for the generator
1. Input is `git ls-files` only, so untracked and ignored files (secrets, build output) never appear.
2. Skip lists: tests, generated, vendored and migration files for the export listing; always skip `.env*`, private export folders, large media masters and backup files.
3. Per-directory character budget; when exceeded, truncate with "... N more" so the reader knows it was cut. Shared folders first (lib, util, components, hooks, services, core, models, schema, api).
4. Deterministic: sorted, no timestamps. A byte-identical rerun is the first test.
5. Fingerprint: hash over `git ls-files -s` for the source, data, migration, test, script and docs paths plus the export lines. Any added, removed or changed file, or changed export, changes it.
6. Fail open: on timeout or error, write nothing destructive, print one line, exit 0 for generation; `--check` exits non-zero when the committed file differs.
7. No network, no execution of project code, no reading of values from data files (key names only; for JSON, parse and print keys, never values).
8. One output file. No git hook (a commit-time hook is a persistent process; graphify's optional post-commit rebuild is the thing to avoid).

## Staleness policy
- Regenerate on demand. The `check` command belongs in the project's health script so a stale index is a visible failure.
- Graphify's approach for comparison: a marker set when the graph is out of date (`needs_update`) and a nudge to rebuild; mtime compared with the graph. Ours uses a content fingerprint, which does not depend on file times.

## Outline commands (no tool needed)
- TypeScript or JavaScript: `grep -nE "^(export|async function|function|class|interface|type|enum)" FILE`
- Python: `grep -nE "^(def |class |async def )" FILE`
- SQL migrations: `grep -nE "^(create|alter|drop) " -i FILE`
- Markdown: `grep -n "^#" FILE`

## Not provided (and what to use instead)
Call graph and importers: `git grep -n "name("`, `git grep -n "from '.*module'"`, the type checker. A tree-sitter graph is the upgrade path only if the repo outgrows this (04-graphify.md; the tool needs a Python toolchain, per-call hooks and has its own staleness problem).
