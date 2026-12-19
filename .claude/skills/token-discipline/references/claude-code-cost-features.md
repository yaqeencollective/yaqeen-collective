# Claude Code cost and context features (official docs, fetched 9 Dec 2026)

Source: extraction 01-claude-code-docs.md sections B and C (vendor documentation; versions and "experimental" features may change; some pages were read only in part). Verify each name with the live command before relying on it.

## See what you are spending
| Need | Feature | Note |
|---|---|---|
| Session cost, per-model usage, cache hit | `/usage` (aliases `/cost`, `/stats`) | Local list-price estimate. Shows a prompt-cache line (v2.1.251+). On subscriptions also an attribution breakdown (skills, subagents, plugins, MCP servers). |
| What fills the context window | `/context` (`/context all`) | Grid plus optimisation suggestions. |
| Skill descriptions cost | `/skills` (press `t` to sort by tokens), `/doctor` (estimates listing cost), `/skill-doctor` (per-skill context cost and usage; v2.1.252+; needs feature-flag fetching, so absent when telemetry fetching is off) | "Every skill in the listing adds to your context on every turn, whether or not Claude ever uses it." |
| Plugin always-on cost | `claude plugin details <name>` | Shows always-on tokens. |
| Instruction-file bloat or conflicts | `/doctor prompt-audit` | |

## Reduce what is loaded
- Instruction file: target under 200 lines (docs). `@path` imports organise but do not reduce cost. Path-scoped rules (`.claude/rules/*.md` with `paths:`) load only when matching files are touched. Block-level HTML comments are stripped before injection, so maintainer notes are free.
- Skills: `description` plus `when_to_use` truncated at 1,536 characters per entry (`skillListingMaxDescChars`); whole listing budget scales at 1% of the context window, least-invoked skills lose descriptions first; `skillOverrides` states `name-only`, `user-invocable-only`, `off`; `disable-model-invocation: true` keeps the description out of context entirely (you invoke it by name). SKILL.md under 500 lines. After compaction only the first 5,000 tokens of each invoked skill are re-attached, combined budget 25,000 tokens, most recently invoked first.
- MCP: tool definitions are deferred by default (only names enter context). Prefer a CLI tool where one exists (docs: more context-efficient than an MCP server). Disable unused servers with `/mcp`.
- Hooks as bounders: docs suggest a PreToolUse hook that pipes test output through `tail -n 100`. (We prefer bounding in the command itself; a hook is code that runs without a prompt and needs separate approval.)

## Reset and compact
- `/clear` between unrelated tasks (costs nothing). `/compact [instructions]`; a "Compact instructions" section in the instruction file steers it. `/rewind` truncates to an already-cached prefix.
- Auto-compaction: `/autocompact`, `autoCompactWindow`, `CLAUDE_CODE_AUTO_COMPACT_WINDOW`; models with a 1M window default to compaction near 400K tokens. `idleCompaction` setting (v2.1.290+).

## Caching (explains surprising cost)
- On by default; each model, and on most models each effort level, has its own cache. TTL 5 minutes by default; 1 hour for the main conversation on a subscription within plan usage.
- Cache-invalidating: switching models, changing effort (not on the 5.5 models), fast mode, adding or removing MCP tools without tool search, enabling plugins with MCP servers, compaction, many images, upgrading.
- Cache-safe: editing the instruction file (re-read only after `/clear`, `/compact` or restart), permission mode change, invoking skills, spawning subagents, toggling `/advisor`.
- Practical rule: do not switch models or effort mid-task unless the reason is worth a cache miss.

## Models, effort, subagents
- Docs: Sonnet handles most coding tasks and costs less than Opus; reserve Opus for complex architectural decisions. Every subagent sends its own requests on top of the main conversation and draws on the same usage.
- Effort: `/effort [low|medium|high|xhigh|max|auto|status]`; the 5.5 models default to `medium`. Thinking cannot be turned off on the 5.5 models.
- Background spend: session recap, idle compaction, prompt suggestions, scheduled tasks, goal check-ins, agent teams (docs: about 7x tokens in plan mode, disabled by default).

## Figures the docs give
Enterprise average about $13 per developer per active day and $150 to $250 per developer per month; under $30 per day for 90% of users. Vendor statement, context only; do not use as a target.
