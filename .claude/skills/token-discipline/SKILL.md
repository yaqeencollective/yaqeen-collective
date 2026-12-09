---
name: token-discipline
description: Keep context and tokens small without cutting safety, accuracy or verification. Use at the start of any multi-file task, review or debugging session, when output from tools is large, or when a session grows long or repeats itself. Merges and replaces minimal-change. Security, data handling, irreversible-action wording, verification evidence and owner-approval rules always win over brevity.
---

# Token discipline

Precedence: approval and legal rules, then safety and accuracy, then this skill. Clarity wins: if a shorter form could be misread, write the longer one. Project facts live in `adapters/yaqeen.md`; the full conflict table is in `references/conflict-table.md`; Claude Code cost features in `references/claude-code-cost-features.md`.

## Use / do not use
Use for multi-file work, reviews, debugging, long sessions. Skip the ceremony for a one-line, clearly specified edit: do it and say what you did.

## Load less
- Find before you read: `docs/INDEX.md` if present (skill `codebase-map`), then `grep -n`, then Read a line range. Read a whole file only if short (about 150 lines) or you will change most of it.
- Never read a big reference or log file whole (over about 500 lines or 20 KB): grep the heading, read that section.
- Bound output at the source: `| tail -n 40`, `grep -n`, `--reporter=dot`, `git diff --stat` before `git diff`. Tool results are re-sent every later turn. Bound by selecting, never by deleting error lines.
- Do not re-read a file you just edited or re-run a passing check nothing has changed under.
- Keep always-loaded text small: instruction files under about 200 lines, skill descriptions front-loaded (docs: 01-claude-code-docs.md B).

## Smallest complete change (merged from minimal-change)
- List every place the change must reach: callers, tests, fixtures, config, exports, docs. Bug fix: grep every caller first, fix once in shared code.
- Take the first rung that fully works: not needed; already in the codebase; platform or installed dependency; one readable line; the minimum.
- Every changed line must trace to the request. Mention unrelated problems; do not fix them.
- One small test for non-trivial logic (branches, loops, parsers, money, security). Bug fixes, money, security, parsers: write the failing test first. Expected values come from an independent source.
- Shortcut comment: `shortcut: <the limit>, <when to upgrade>`.

## Fix causes
Reproduce with a command that fails for this bug. State the cause as a falsifiable prediction. Change one thing at a time. After three failed fixes, stop and re-plan.

## Delegate narrowly
Inline by default. A subagent only for read-heavy fact-finding or an independent review of a risky diff. Original equivalent brief:
> Question: <one question>. Look only in <paths>. Return: answer in 10 lines, each claim with file:line, then a verdict. No file edits. Claims without file:line will be rejected.

## Verify before you claim
Before "done", "fixed" or "passing": run the check this turn, read the output, quote the result, name the level (unit, local database, local browser, preview, live). View UI rendered. "Should work" is a stop sign.

## Say less, never less accurately
- Chat: result first; no recap, no narration per tool call, no restating the task.
- Always full and exact: security and data-handling statements, anything irreversible or needing approval, error text, verification evidence, assumptions, text written to files or commits.
- Never drop negations ("not", "never", "only", "except"). Numbers and units exact.
- End with one line: what was skipped or not checked, plus any risk.

## Ask rarely
Ask only about material choices (money, law, data, brand), once, as a numbered list each with a recommended default. Find repo facts yourself. For anything else: state the assumption in one line and continue.

## Long sessions
If the session is long, repeating itself or retrying a failed fix, write a handoff (template: `references/handoff-template.md`) and continue fresh. Original equivalent prompt:
> Write a handoff for a fresh agent: goal; state split into verified and not; files in play, one line each; what was tried and why it failed; best current theory; next steps with file:line; constraints. State today's date and say every claim must be re-checked against the repository before acting.

## Verify this skill is helping
Measure with the usage fields of real runs (skill `token-eval`); never quote an estimated saving. If a run costs more with the skill and correctness is not better, drop the rule that caused it.

## Never
- Trim or compress security, data-handling, approval, legal or irreversible-action wording; auto-compress instruction files.
- Cut validation at trust boundaries, auth and access checks, idempotency, accessibility, error handling that protects data, honest verification status, commercial numbers staying in config.
- Install a hook, proxy or memory tool that records prompts or tool output to save tokens.
- Delete working code only to satisfy a ritual; revert only on evidence.
- Compare output tokens alone, or trust a vendor saving figure.

## Sources
- DietrichGebert/ponytail @ ebd8654c2c62, MIT (ladder, scope, never-cut, shortcut comments; extraction 04-ponytail.md)
- JuliusBrussee/caveman @ c5fea1e0b4f1, Apache-2.0 (when to break terseness, bound output; 04-caveman.md)
- obra/superpowers @ 22f0b463e7a5, MIT (evidence before claims, root cause; 04-superpowers.md)
- mattpocock/skills @ 1fffdf0c54d9, MIT (diagnose-by-loop, writing-for-agents, handoff; 04-mattpocock-skills.md)
- thedotmack/claude-mem @ 19472b6abfe7, Apache-2.0 (handoff sections, plan scope test; 04-claude-mem.md)
- multica-ai/andrej-karpathy-skills @ 2c606141936f, no licence file: ideas paraphrased only, no wording reused (04-karpathy-skills.md)
- Official docs, fetched 9 Dec 2026 (01-claude-code-docs.md B and C); local synthesis 04-token-engineering-synthesis.md
