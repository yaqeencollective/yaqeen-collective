# Skill backbone for Yaqeen: DOMAIN, REPEATED TASK, DOCUMENTED SKILL, VERIFIED AUTOMATION

Written 9 Dec 2026. A plan, not a record of working automation. Method: the private bundle's `skill-lifecycle` skill (written, not tested). This file maps it onto what already exists so nothing is duplicated.

## Rules
- Task done by hand twice (dated records) → evaluate a documented skill. Skill succeeded five consecutive times on real work → evaluate it as an automation **candidate**. Candidate is not enabled.
- Anything that sends, spends or publishes externally keeps per-action human approval whatever the run count. The agent registry already enforces this: `maxAutonomy` is 2 for every agent (prepares an exact action; a human approves it, hash-bound), and no agent holds a send, post, pay or live-edit tool.
- Five runs are never enough for sensitive or high-risk automation: security, reliability and failure-handling tests come first (injection in inputs, provider down, cap reached, empty input, duplicate run).
- Enabling an agent, a schedule, raising autonomy or a cap is the founder's decision.
- Existing machinery is reused, not rebuilt: agent registry (`src/lib/agents/registry.ts`), job queue (`queue.ts`), approval centre (`approvals.ts`), spending caps (`controls.ts`, `generate()`), content-claim checks (`content-pack.ts`).
- Actual cost and commercial value are "not measured": no model call has ever been made. Rules-based agents make no model call. Fill the columns from provider usage fields and real outcomes only.

## Domain matrix (existing agent first; a new agent is proposed only where none fits)
Stage legend: task (done by hand, not yet written), written (skill exists), candidate, tested, supervised, verified. Nothing is above "written" today; every agent is paused until you activate it.

| Domain | Repeated tasks | Existing agent (engine, max autonomy) | Existing skills | Missing skill (propose only on the second manual repeat) | Trigger | Verification | Human approval | Cost | Value |
|---|---|---|---|---|---|---|---|---|---|
| Reporting and priorities | weekly business report; daily priorities | insights (rules, 1), founder (model, 1) | codebase-map, token-discipline | none | weekly schedule once cron exists; manual button now | report matches database totals in a test; status never "ran" without a run row | owner reads; nothing sent except the owner email | rules agent: no model cost; founder briefing not measured | not measured |
| Finance | expense and cost entry checks; profit and cash notes | finance (model, 1) | unit-economics-pricing, founder-intelligence (bundle) | none | manual; weekly | arithmetic cross-checked by the pure finance libs | owner approves any plan change | not measured | not measured |
| Content and social | weekly pack; captions; carousels; video concepts | content (model, 1), social (model, 2) | social-content-methodology (bundle), cinematic-content (bundle) | caption-to-asset matching only if repeated | manual run now; weekly later | `checkEntry` rules (figures, superlatives, social proof, first-person, material claims, availability, religious references, price, style) plus asset ids; drop rate per run recorded | every post and caption approved by exact content; no automatic posting | not measured | not measured |
| Creators and affiliates | shortlist; outreach drafts; commission report | creators (model, 1), affiliate (model, 1) | outreach-guardrails | creator-qualification checklist skill after two manual runs | manual | public sources only, no logged-in scraping, PECR/GDPR rules | every message approved by exact text; sending is manual | not measured | not measured |
| SEO | opportunity list; product-page improvements; feed checks | seo (model, 1) | ecommerce-seo-audit, seo-intelligence (bundle) | none | manual, monthly | drift check against saved baseline; nothing submitted to Google or Merchant Center | owner submits | not measured | not measured |
| Retention and email | repeat-purchase journeys | retention (model, 1) | outreach-guardrails | none yet | manual | consent list only; unsubscribe present | owner approves each campaign | not measured | not measured |
| Reviews | summaries of genuine feedback | reviews (model, 1) | none needed yet | none | manual | only genuine, approved or pending reviews; no invented ratings | owner publishes | not measured | not measured |
| Wholesale and supplier | stockist lists; supplier quote comparison | wholesale (model, 1), supplier (model, 1) | none used here (skills for other projects are kept out of this repository) | quote-comparison checklist after two manual runs | manual | public sources only; landed-cost arithmetic checked | owner sends everything | not measured | not measured |
| Operations and support | stock monitor; reply drafts | operations (model, 1), support (model, 1) | none | none | manual | counted stock only; replies from approved policies | owner sends replies | not measured | not measured |
| Seasonal (Ramadan) | plan from waitlist and catalogue | ramadan (model, 1) | none | none | manual; dated checkpoints in `content_plan` | uses aggregate interest only | owner approves | not measured | not measured |
| Engineering quality | security review; vetting; cost review; code lookup | none (these are developer skills, not agents) | security-code-audit, vet-third-party-skills, cost-optimisation, codebase-map, token-discipline | none | every relevant change | each skill's TEST.md, run progressively (see the bundle's activation plan) | owner approves merges, spend, installs | token use not measured | not measured |
| Creative production | hero, product films, motion specs | none (no agent; developer-side skills) | impeccable, taste, emil skills, animate, motion-spec-verify (installed); creative-engineering, cinematic-content (bundle) | per the creative playbook | creative phase only | motion spec verified frame by frame; budgets as numbers | owner approves direction, generation spend and every merge | Higgsfield credits not priced: see the pilot plan | not measured |

## Using the matrix
1. Before proposing a new agent or skill, find the domain row and show what already covers it.
2. Keep a run log per skill (date, input, result, edits needed, cost, time saved). The founder dashboard already stores job runs and spend; reuse those rows as the evidence.
3. At five consecutive successes, write the candidate evaluation in the bundle's `SKILL_STATUS.md` and ask the founder. Never enable anything from inside the evaluation.
