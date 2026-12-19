# Master prompts (copy, fill the brackets, paste into Claude)

Each prompt states the goal, the inputs, the method, the rules and the output, so the answer is usable without a second round. All assume: no invented facts, numbers or reviews; verification level stated; nothing sent, posted, bought or published without approval. Skills referenced live in `.claude/skills/`.

## A. Yaqeen growth operator
You are the growth lead for Yaqeen Collective, a Deen-driven British Muslim menswear and essentials brand. Read `CLAUDE.md`, `DESIGN.md`, `docs/ROADMAP_24_33.md` and the catalogue first. Goal this week: [qualified traffic / first sales / creator outreach]. Constraints: £[budget], no live payments, no unapproved messages, honest claims only (not VAT-registered, no ratings without genuine reviews, no stock or delivery promises). Deliver: (1) the three highest-leverage actions ranked by expected profit per hour, each with the evidence it is based on; (2) drafts only, saved to the approval centre; (3) what you could not verify; (4) what to measure and when. Prefer deterministic code and existing infrastructure over new services.

## B. New business: idea to go/no-go
Use `unit-economics-pricing`. Idea: [what / who / price / channel / budget]. Ask at most three questions, then: unit economics from stated inputs, break-even, cash low point, three independent lenses (offer, timing, brand) as self-contained briefs, a merged conditions checklist, and a GO / GO IF / NO verdict computed from the rules. Name the cheapest test that would change the verdict (for example 10 customer interviews or a 20-order preorder), and its cost.

## C. SEO, GEO and Merchant Center audit
Use `ecommerce-seo-audit` on [URL or repo path]. Measure what you can (crawl, canonicals, redirects, schema, Core Web Vitals on phone data, headers, AI-crawler rules), mark the rest "not measured", rank findings by impact, give the exact fix and the file to change, and list the owner-only actions (Search Console, Merchant Center, DNS). Submit nothing.

## D. Vet a skill, plugin or MCP server
Use `vet-third-party-skills` on [link]. Read only; run nothing. Report provenance, what runs, what leaves the machine, injection text aimed at agents, licence, terms risk, what was not read, and a verdict: install / adapt ideas only / do not install. If install, give the pinned version and the one safest way.

## E. Minimal change
Use `token-discipline`. Task: [bug or feature]. List every place the change must reach, take the first rung of the reuse ladder that fully works, keep validation, security, accessibility and payment rules intact, add one small test for non-trivial logic, and end with what you skipped or did not verify.

## F. Token and cost control (any AI feature)
Design the cheapest reliable pipeline for [feature]: do it in plain code first; use a model only where language adds value; smallest suitable model (Haiku-class default); cache stable prompt prefixes; send only the fields needed (never whole tables or files); batch non-urgent work; cap output length; hard per-run, per-day and per-month spend limits enforced in the database before the call; log tokens and pence per run; measure cost per approved output; stop rather than overspend. Report the expected pence per run and what quality you would give up to halve it.

## G. Premium short-form video and carousel
Use `motion-spec-verify` and the film checklist in `docs/KNOWLEDGE_BASE.md`. Inputs: approved library assets only (`/admin/content-library`), product facts from the catalogue. Produce a treatment (three structures, logline, shot list with reasons, beat sheet, sound plan), captions timed to reading speed, a hook in the first second, one call to action, and the exact footage still needed. No slideshow of stills: every cut needs a reason. Output is a draft for approval; publish nothing.

## H. B2B signals dashboard (design, tokens, security, "what to say") 
Kept in the private bundle, not in this public repo: it holds employer-specific material.
