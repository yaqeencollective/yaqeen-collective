# Yaqeen adapter for cost-optimisation

Project-specific facts only. The universal ladder and policies are in `../SKILL.md`.

## Authority
- Source rule: `docs/COST_PRINCIPLE.md` (founder instruction, 8 Dec 2026; read-only for this skill). The eight-rung ladder in the skill is that file restated. The founder alone approves spend, plan upgrades, settings changes, subscriptions.
- Existing infrastructure for rung 1: Next.js, Supabase, Vercel, Stripe, Resend, GitHub.
- Registers to reassess when a service is added: `data/services.json` and `docs/INFRA_COSTS.md`.

## Standing limits (CLAUDE.md, founder-approved maximums, applied live 8 Dec 2026)
- Overall AI spend: 800p a month and 100p a day; Anthropic provider cap 400p; Content agent 300p a month, 50p a day, 20p a run; Haiku 5.5 only; larger models off until a task needs them and the founder approves. Every agent is paused and nothing has run; `ANTHROPIC_API_KEY` is still not in Vercel (state as of 9 Dec 2026).
- The approved one-off $5 API credit is earmarked for the Content agent. Do not use it for experiments or evals without the founder. No auto top-up. Nothing else is bought.
- All application model calls go through `generate()` and its database spend guard (`lib/ai/pricing.ts` holds verified prices; never add a model without a verified price). The Claude Code Advisor and `model` settings do not touch this path.
- Chat subscriptions (Claude, ChatGPT) do not include API credits and are not an unattended automation route.

## Advisor
- Stays off until the founder enables it (CLAUDE.md approval list: changing global Claude settings). Do not run `/advisor <model>` persistently, edit `advisorModel`, or edit user settings on your own; per-task use needs a go-ahead and `/advisor off` afterwards.
- The settings assembly (Sonnet main, Opus advisor, Haiku subagents) is an option only, never applied by an agent.

## Free and third-party providers (recorded verdicts, 9 Dec 2026, from extraction 05-security-adoption-plan.md as summarised in `vet-third-party-skills` adapter)
- FreeLLMAPI: not for production. OmniRoute: rejected. Pooling free-tier keys is never a production route.
- Customer, supplier and order data, Stripe and Supabase output, `.env*` contents and employer material never go to any provider except the approved route in `generate()`.
- Hosting: Vercel for development and previews; an upgrade to a commercially permitted plan is needed before launch or any genuine order, and needs the founder. Railway is a prepared, zero-spend trial that has not been run.

## Paid generation (Higgsfield, 9 Dec 2026, read-only connector queried, nothing spent)
- Account state observed: one private workspace, plan free, 10 credits, no generation history. The connector cannot generate, upload or purchase; the full connector, any top-up, subscription or paid generation needs the founder's separate approval.
- `models_list` shows parameters and limits but not credit cost per call: state no price. Site, pricing and terms were blocked from the sandbox: commercial-use terms, watermarking on the free tier and pricing are not verified.
- Deterministic rendering first (own CSS and ffmpeg, HyperFrames or Remotion if later adopted); generative video is a bounded, approved, per-asset exception, starting from the founder's genuine product footage only where rights and accuracy are confirmed.
- A generated garment must never misrepresent fabric, cut or colour; religious references need human verification; generated media is labelled "Concept preview", never a real product photograph. Face and person models are out of scope for this brand unless the founder decides otherwise.

## Evidence on screen
The Agents screen reports cost, outputs approved and cost per approved output per agent. Use the same definitions in `references/cost-log-template.md`; time saved and revenue stay "not measured".
