# Cost principle: maximum value, minimum expenditure (permanent)

Founder instruction, 8 Dec 2026. Yaqeen is a small business and does not accumulate subscriptions or operating expense before consistent revenue. Every integration, service, AI model and automation is judged by these questions, **in this order**, before anything is bought, connected or built:

1. Can existing infrastructure (Next.js, Supabase, Vercel, Stripe, Resend, GitHub) already do it?
2. Can ordinary code do it without AI? (Arithmetic, filtering, scheduling, VAT and stock monitoring, commissions, review timing, email personalisation, segmentation, duplicate detection and alerts are always code.)
3. Is there a free official integration?
4. Can an existing, authorised subscription provide it? (Your ChatGPT and Claude plans do **not** include API credits and are not an unattended automation route: never assume they do.)
5. Is there a reliable open-source alternative?
6. Can it run less often without losing commercial value?
7. Would paying genuinely improve quality, create revenue or save significant time?
8. Is the expected benefit proportionate to the cost?

## Standing rules
- Never pick a paid service because it is easier to integrate. Never sacrifice security, reliability, customer experience or commercial quality to save a few pounds: where paying is justified, say so and show why.
- AI is used only where language adds value (concepts, scripts, carousel copy, outreach, supplier quotation reading, research, feedback analysis, complex recommendations). Default model Haiku 5.5; larger models off until a task needs them and the founder approves.
- Batch calls, reuse approved content, cache, avoid re-analysing unchanged data, keep context short, schedule research by commercial need.
- One shared scheduler and one shared AI door (`generate()`) for all 15 agents. No separate paid agent platforms, CRM, review platform, social scheduler, email marketing tool, prospecting database or video-generation subscription without an evidence-based case.
- Spend caps are **maximums, not targets**. Automatic top-ups stay off. Nothing is bought beyond the approved $5 one-off API credit without the founder's separate approval.
- Spending decisions follow evidence: the Agents screen shows cost, outputs approved and cost per approved output per agent, and flags agents that spend without producing approved work. Time saved and revenue are shown as "not measured" until genuinely measured; never estimated.
- Reassess `data/services.json` and `docs/INFRA_COSTS.md` whenever a service is added.

## Founder cost decision, 18 Dec 2026
Target essential website infrastructure of about £25 to £30 a month or less. No Vercel Pro or Supabase Pro purchase approved; hosting and database options are to be assessed (Railway and Cloudflare first) with GBP, VAT and overage assumptions, billing alerts, and no circumvention of provider limits. Prefer free tiers where permitted, pay-as-you-go AI, model-free automation, and the existing dashboard over new subscriptions. Full scope and deliverable: `docs/MASTER_ROADMAP.md`, "Infrastructure cost strategy".
