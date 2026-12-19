---
name: cost-optimisation
description: Decide, before buying, connecting or building anything, whether a tool, model, service, subscription or automation is worth its cost. Use when adding an integration, choosing a model or provider, proposing a paid generation or video tool, enabling the Claude Code Advisor, using a free LLM provider, or reviewing spend. Gives the decision ladder, Advisor use policy, free-provider rules and a cost-per-approved-output log. Never spends anything itself.
---

# Cost optimisation

Principle: maximum value for minimum expenditure, without sacrificing security, reliability, customer experience or commercial quality. Where paying is justified, say so and show why. Spend caps are maximums, not targets. This skill decides and records; it never buys, subscribes, tops up or generates. Project figures and accounts are in `adapters/yaqeen.md`.

## Use / do not use
Use before adding or paying for anything, when choosing a model or provider, when asked "is it worth it", and when reviewing a month's spend. Do not use to justify a purchase already made: run the ladder honestly, and "stop" is a valid result.

## The decision ladder (stop at the first rung that fully works)
Source: the project owner's cost principle (docs/COST_PRINCIPLE.md, see adapter), applied here to any tool, model or service. Answer in order, in writing, one line each:
1. Can the infrastructure we already run do it?
2. Can ordinary code do it without AI? (Arithmetic, filtering, scheduling, monitoring, commissions, review timing, personalisation, segmentation, duplicate detection and alerts are always code.)
3. Is there a free official integration?
4. Does an existing, authorised subscription provide it? (A chat subscription does not include API credits and is not an unattended automation route; never assume it does.)
5. Is there a reliable open-source alternative (vetted with `vet-third-party-skills`)?
6. Can it run less often without losing commercial value?
7. Would paying genuinely improve quality, create revenue or save significant time?
8. Is the expected benefit proportionate to the cost?
Original equivalent prompt:
> Evaluate <tool or service> for <job>. Walk the eight-rung ladder in `cost-optimisation`, one line per rung with the evidence. State the cheapest option that fully works, what it gives up, and the recurring cost with its source (a provider page read today, not memory). Mark any figure you could not verify as "not verified". End with ADOPT, TRIAL (bounded, with a cap and a stop date), or DECLINE, and who must approve.

## Rules
- Never pick a paid option because it is easier to integrate. Never cut security or quality to save a few pounds.
- AI only where language adds value (drafting, reading unstructured text, research, analysis). Default to the cheapest adequate model; larger models stay off until a task needs them and the owner approves.
- Batch calls, reuse approved output, cache, do not re-analyse unchanged data, keep context short.
- One shared scheduler and one shared model door per project; no separate paid agent platform, CRM, review tool, scheduler, email-marketing tool, prospecting database or video-generation subscription without an evidence-based case.
- Decisions follow measured evidence (below). Never invent time saved or revenue; show "not measured".
- Reassess the services and costs register whenever a service is added.

## Claude Code Advisor: off by default, per task only, measured
Facts (docs, 01-claude-code-docs.md A; experimental, may change): a second, stronger model consulted at decision points; each call is billed at the advisor model's rates on top of the main model (on subscriptions it counts toward plan limits); the advisor re-reads the whole transcript uncached on every call, so cost grows with session length; there is no setting to cap or force calls; subagents inherit the advisor.
Policy:
1. Default off. Enabling it is a settings change that needs the owner's approval where the project says so.
2. Enable only for a long multi-step task, a recurring error, or an independent check before declaring a risky task done. Not for short tasks (docs: less value).
3. Scope it to one task: `claude --advisor <model>` for a single session, or `/advisor <model>` then `/advisor off` when done (the slash command saves to user settings and persists). `CLAUDE_CODE_DISABLE_ADVISOR_TOOL=1` is the hard off.
4. Advisor must rank at or above the main model (details and pairing table: `references/advisor.md`). Do not use a Fable advisor without approval (it bills to usage credits where Fable does).
5. Measure: note `/usage` before and after, record "advisor on" in the log, compare retries and correctness against a comparable task without it.
6. Keep it off in sessions that fan out subagents unless accepted: a cheap subagent can call the expensive advisor (inference from the docs).
7. Stop rule: after a small trial (say 3 tasks, our choice, general knowledge, unverified) with no measured gain in fewer retries or higher correctness, leave it off.
These settings change only local Claude Code, not an application's own API calls.

## Free and third-party providers
- Never send confidential information to an unverified provider: customer or personal data, credentials, private source, unreleased commercial terms, employer material.
- "Verified" means: terms and data-retention and training policy read, jurisdiction known, owner approval recorded. Checklist: `references/provider-checklist.md`.
- Pooling free-tier keys or unofficial routers is for experiments on public, non-sensitive text only, never production (the project's recorded verdicts are in the adapter).
- A free tier is a trial, not a plan: record its limits and what happens when they end.

## Paid generation (images, video, voice, models)
- Needs the owner's explicit approval per spend, a per-asset cap, and a balance check before and after. No auto top-up, no subscription, no connector upgrade without approval.
- A read-only connector that lists models does not show credit cost per call (08-higgsfield-connector.md); never state a price you have not read from the provider, and do not assume commercial-use terms, licence or watermarking.
- Cheap path first: deterministic rendering (templates, ffmpeg, CSS) before generative output. Generated media is labelled as concept preview, never as a genuine product photograph.

## Log cost per approved output
Template: `references/cost-log-template.md`. Per run record the provider usage fields, real cost, outputs produced, outputs a human approved, and cost per approved output (spend divided by approved). Flag any agent or tool that spends with zero approved outputs. Unknown values are written "not measured", never estimated.

## Verify it worked
- The ladder answer exists in writing with evidence for every rung, and the chosen option is the cheapest that fully works.
- The log row exists and its figures come from provider usage fields or invoices.
- No purchase, top-up or subscription happened without a recorded approval.

## Never
- Buy, subscribe, top up, upgrade or enable paid usage; or edit global settings; without the owner.
- Assume a chat subscription covers API usage.
- State a price, saving or time saved you did not measure or read from the provider.
- Route confidential data through a free or unverified provider.
- Add a tool that records prompts or tool output, or a proxy in the request path, to save money.

## Sources
- Project cost principle, docs/COST_PRINCIPLE.md (read-only; founder instruction 8 Dec 2026)
- Official docs, fetched 9 Dec 2026: advisor, costs, model-config (extraction 01-claude-code-docs.md A and C)
- Higgsfield read-only connector, queried 9 Dec 2026, nothing spent (extraction 08-higgsfield-connector.md)
- Method context: extraction 04-token-engineering-synthesis.md (no saving stated without a measurement); mattpocock/skills @ 1fffdf0c54d9, MIT (tool-economy retro question); Caveman @ c5fea1e0b4f1, Apache-2.0 (compare provider-billed totals)
