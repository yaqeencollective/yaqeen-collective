# Third-party design skills — sources, licences, pins

Reviewed Dec 2026 before committing. All are agent instruction files (Markdown/JS helpers); none runs at install. No secrets, tokens, `node_modules` or binaries are committed.

| Skill(s) | Source (official) | Pin | Licence | How it persists |
|---|---|---|---|---|
| `animate`, `break-ui`, `emil-design-eng`, `improve-animations`, `review-animations` | github.com/emilkowalski/skills (author: Emil Kowalski; emilkowal.ski/skill) | commit `f2a50de0df80919bea4a498af1c7d2b38bce5ebf` (see `skills-lock.json`, with content hashes) | MIT | **Committed** in `.claude/skills/` (text only, ~150 KB) |
| `impeccable` (+ 5 agents) | github.com/pbakaus/impeccable, `npx impeccable install` | version `0.1.36` (`.claude/skills/impeccable/scripts/VERSION`) | Apache-2.0 | **Committed** in `.claude/skills/impeccable`, `.claude/agents` (2.4 MB text). Installed with `--no-hooks`; telemetry off. Engine binary is NOT committed: downloaded to `~/.impeccable/bin` by its launcher, which verifies `engine-checksums.txt` (needs `impeccable.style` on the environment allowlist) |
| `design-taste-frontend` (Taste) | github.com/Leonxlnx/taste-skill (not the unrelated npm `taste-skill`) | commit `952435f63acece7d2fcb4b4d3c1786c1c43603e0` | MIT (per repo README) | **Restored, not committed** (40 MB incl. photo assets) by `scripts/restore-dev-toolkit.sh`; gitignored |

Notes
- Impeccable's `animate` command and Emil's `animate` skill are different things; both are available.
- Taste ships a `Stop` hook (`gate.mjs`) that only acts when a `.taste-skill/` build folder exists; its scripts fetch fonts/icons/photos from public CDNs when run. Review before bumping the pin.
- Impeccable's own design hook was deliberately NOT installed (it downloads an engine and runs outside model approval). Add only with owner approval.
- Updating: review the upstream diff, change the pin in `scripts/restore-dev-toolkit.sh` / re-run `npx skills update` / `npx impeccable update`, commit as its own checkpoint.

## Own-authored skills distilled from third-party ideas (9 Dec 2026)
`vet-third-party-skills`, `security-code-audit`, `token-discipline` (replaced `minimal-change` on 9 Dec), `cost-optimisation`, `codebase-map`, `ecommerce-seo-audit`, `unit-economics-pricing`, `motion-spec-verify`, `outreach-guardrails` in `.claude/skills/` are **our own text**, written after reading the public repos listed in `docs/KNOWLEDGE_BASE.md` (SkillSpector, claude-seo, founder-skill, reanimate, Sellbird, ponytail). No third-party code was copied or installed; nothing needs pinning. Prompts: `docs/MASTER_PROMPTS.md`.


## Skill status (9 Dec 2026)
Written and installed: yes for the nine above. Source-reviewed and security-reviewed: the sources they were distilled from were read and assessed under `vet-third-party-skills` rules; no third-party code was copied. Tested: only the `vet-third-party-skills` grep checklist (planted sample) and the `codebase-map` generator (determinism, stale check). Every other TEST.md check is unrun, so no skill is described as operational. The full per-skill table, including skills not installed here, is in the private bundle.
