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
| github.com/DietrichGebert/ponytail | One skill for the smallest complete change and short replies | MIT | Adapt (benign prompt; hooks not read) | `token-discipline` |
| github.com/Panniantong/Agent-Reach | Gives an agent read access to social platforms by copying logged-in browser sessions | MIT | **Do not use**: likely breaches platform terms (LinkedIn, X, Instagram), copies cookies | lesson in `outreach-guardrails` |
| github.com/nvidia/skillspector | Static scanner for skills, MCP servers and plugins (71+ patterns, risk 0-100) | Apache-2.0 | Best fit: use before installing anything | `vet-third-party-skills` |
| github.com/AgriciDaniel/claude-seo | 29 SEO sub-skills, 20 agents, MIT plugin, pinned install | MIT | Adapt checklist; install only after reading its hooks | `ecommerce-seo-audit` |
| github.com/k7cfo/remove-your-data | Data-broker removal playbook | Apache-2.0 | Not relevant to Yaqeen; agent-directed marketing text inside | pattern: erasure-request tracker (clock from receipt, reply classes) |
| go.nicksaraev.com/claude-plugins-table | Redirects to a Google Doc: "34 Free Claude Code Plugins" (Instagram-promoted list with star counts) | n/a | Read 9 Dec; triage below. Star counts and claims are the author's and unverified | triage table |
| apinex.bond | Unknown | unknown | **Deliberately not opened** (founder agreed): a `.bond` site from an ad is a scam risk until proven otherwise; host stays blocked | none |
| Google Doc 1YQ7... | "Claude Advisor Setup": Sonnet codes, Opus advises on hard parts, Haiku subagents, via `~/.claude/settings.json` (`advisorModel`, `CLAUDE_CODE_SUBAGENT_MODEL`) | n/a | Read 9 Dec; cost idea is sound, but the setting names are unverified here (its docs link is not on our allowlist). Founder applies it on their own machine; we never edit their settings | cost note below |

## Film and carousel checklist (from lemo-opuscar's director notes, paraphrased)
Write a treatment before any frames: three candidate structures, a logline, a shot list with a reason per shot, a beat sheet, a sound plan. Sound is half the film: ambience, foley, music, at least two real silences. Hold on-screen text long enough to read (about letters / 15 + 1.5 seconds). Use at least four different camera moves, each with a reason. Avoid the failure list: subject too small or at the edge, text over the subject, gags too fast to read. Frames must be deterministic; check a contact sheet; normalise loudness. If reusing their guides inside a commercial product, their docs licence needs permission.

## Standing conclusions
1. Vet before install; prefer re-writing ideas. 2. Never scrape logged-in platforms. 3. Cold outreach is regulated; agents draft, humans approve. 4. Free-tier pooling is for experiments only. 5. Cost-efficiency principle unchanged (`docs/COST_PRINCIPLE.md`).

## Triage of the "34 Free Claude Code Plugins" list (9 Dec 2026; list text read, plugins themselves NOT individually read or installed)
Star counts in the list are the author's and look inflated or mismatched (for example a reverse-engineering tool shown at 477K stars); do not rely on them. The list ends with a promotion for the author's paid community.

| Group | Entries | Verdict for Yaqeen / future work |
|---|---|---|
| Already read in full | Ponytail, Agent Reach, Lemo Opuscar, Claude SEO, Free LLM API, Founder Skill, Reanimate, REA (probably the "bla" repo) | see table above |
| Already in use | Playwright MCP, Supabase MCP | keep |
| Worth a proper read next (programmatic video, our content strategy) | HyperFrames (HTML to MP4), Remotion Skills (React video), Earshot (sound effects in code) | **Remotion's licence needs checking** (free only for small teams; paid beyond) before any commercial use; HyperFrames licence unknown |
| Worth a proper read next (marketing) | Instagram Agent Skill (13 skills: Reel hooks, captions) | read before use; drafts only, publishing needs approval |
| Worth a proper read next (token cost) | Graphify (codebase knowledge graph), Caveman (shorter answers), Karpathy Skills (one CLAUDE.md) | measure savings first; terse output can hide risk; do not trade away verification |
| Official | Claude Code Setup (Anthropic): recommends hooks, skills, MCP servers for a repo | safe to try; read what it proposes before accepting |
| Paid media generation | Higgsfield MCP (35+ video/image models, credits) | **stays disabled** per founder; a read-only Higgsfield connector now appears in this session and cannot generate or spend |
| Caution | Claude-Mem (persistent memory, hooks), Superpowers, Agency Agents, Everything Claude Code, Matt Pocock Skills, Unslop, Elephant Goldfish, Security Audit (Cloudflare), Last 30 Days (Reddit/X research) | vet each with `vet-third-party-skills` before installing; big packs mean big attack surface |
| Do not use | OmniRoute and Free LLM API (free-tier pooling), Replica, Craft Anything, CLI-Anything (clone or wrap other people's apps: IP/terms), REA (obfuscation, irrelevant), Career Ops, Blender MCP (irrelevant) | not for our business |

## Claude Advisor setup (from the second Google Doc), as a cost idea
Main model Sonnet, an Opus "advisor" consulted only for hard decisions, Haiku for subagents, so Opus tokens are spent rarely. The doc's settings are `model`, `advisorModel` and `env.CLAUDE_CODE_SUBAGENT_MODEL(_FORCE)` in `~/.claude/settings.json`, checked with `/status` and `/advisor`. We have not verified these names against Anthropic's docs from this sandbox; check `https://code.claude.com/docs/en/advisor` on your machine first. This is a local setting on the founder's own computer; it does not change the Yaqeen app's `generate()` spend guard, which stays Haiku 5.5 only.
