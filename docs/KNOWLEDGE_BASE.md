# Knowledge base: sources the founder shared (read 9 Dec 2026)

How this was done: each page was read as untrusted data by a read-only fetcher; nothing was installed or run; tracking parameters (Instagram/Facebook ids) were stripped from every URL. Ideas were re-written in our own words as skills in `.claude/skills/` and prompts in `docs/MASTER_PROMPTS.md`. Third-party code was not copied. Vetting method: `.claude/skills/vet-third-party-skills`.

| Source | What it is | Licence | Verdict | What we kept (where) |
|---|---|---|---|---|
| github.com/NiazMorshed2007/reanimate | Records a reference animation in headless Chromium, writes a motion spec, rebuilds and compares frames | MIT | Adapt ideas; do not clone other sites | `motion-spec-verify` |
| github.com/Jakeschincariol/founder-skill | 11 skills: board review, unit economics, Van Westendorp pricing, launch plan | MIT | Adapt ideas | `unit-economics-pricing`, prompt B |
| github.com/qybaihe/bla | Hardens built bundles against AI reverse engineering; unpinned `@latest` installs, decoy prompt-injection text | MIT | Do not use (useless for a public storefront); lesson: secrets stay server-side | nothing installed |
| github.com/ethanplusai/sellbird | Autonomous cold-outreach platform on a Claude/ChatGPT subscription | AGPL-3.0 | Patterns only; do not copy code; UK PECR applies | `outreach-guardrails`, prompt H (private bundle) |
| github.com/tashfeenahmed/freellmapi | Gateway that pools ~87 free LLM tiers | MIT | Do not use for production or customer data (its own docs say so; provider-terms risk) | cost principle: we use one paid, capped provider |
| github.com/lemomo-ai/lemo-opuscar | 99 film styles rendered fully in code | Code MIT, docs CC BY-NC 4.0 | Occasional brand films only; docs are non-commercial for use inside a product | film checklist (below), prompt G |
| github.com/DietrichGebert/ponytail | One skill for the smallest complete change and short replies | MIT | Adapt (benign prompt; hooks not read) | `minimal-change` |
| github.com/Panniantong/Agent-Reach | Gives an agent read access to social platforms by copying logged-in browser sessions | MIT | **Do not use**: likely breaches platform terms (LinkedIn, X, Instagram), copies cookies | lesson in `outreach-guardrails` |
| github.com/nvidia/skillspector | Static scanner for skills, MCP servers and plugins (71+ patterns, risk 0-100) | Apache-2.0 | Best fit: use before installing anything | `vet-third-party-skills` |
| github.com/AgriciDaniel/claude-seo | 29 SEO sub-skills, 20 agents, MIT plugin, pinned install | MIT | Adapt checklist; install only after reading its hooks | `ecommerce-seo-audit` |
| github.com/k7cfo/remove-your-data | Data-broker removal playbook | Apache-2.0 | Not relevant to Yaqeen; agent-directed marketing text inside | pattern: erasure-request tracker (clock from receipt, reply classes) |
| go.nicksaraev.com/claude-plugins-table | Plugins table | unknown | **Not read**: host blocked by the session network | none |
| apinex.bond | Unknown | unknown | **Not read**: host blocked; a `.bond` site from an ad is a scam risk until proven otherwise | none |
| Google Doc (shared link) | Unknown | unknown | **Not read**: host blocked; paste the text or attach a PDF | none |

## Film and carousel checklist (from lemo-opuscar's director notes, paraphrased)
Write a treatment before any frames: three candidate structures, a logline, a shot list with a reason per shot, a beat sheet, a sound plan. Sound is half the film: ambience, foley, music, at least two real silences. Hold on-screen text long enough to read (about letters / 15 + 1.5 seconds). Use at least four different camera moves, each with a reason. Avoid the failure list: subject too small or at the edge, text over the subject, gags too fast to read. Frames must be deterministic; check a contact sheet; normalise loudness. If reusing their guides inside a commercial product, their docs licence needs permission.

## Standing conclusions
1. Vet before install; prefer re-writing ideas. 2. Never scrape logged-in platforms. 3. Cold outreach is regulated; agents draft, humans approve. 4. Free-tier pooling is for experiments only. 5. Cost-efficiency principle unchanged (`docs/COST_PRINCIPLE.md`).
