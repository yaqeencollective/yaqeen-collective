# AI model provider: recommendation, costs and how to connect (nothing is connected or paid for yet)

Prepared 8 Dec 2026. **No key exists, no model call has ever been made, no money has been spent.** Your Claude and ChatGPT subscriptions are separate products and do **not** include API credits.

## Recommendation
**One provider: Anthropic API (direct), pay-as-you-go, starting with $5 of credit.**
- **Default model: Claude Haiku 5.5** (`claude-haiku-5-5`) for classification, extraction, tagging, summaries, captions, creator qualification, support drafts and every structured workflow.
- **Sonnet 5.5** (`claude-sonnet-5-5`) allowed but off by default, used sparingly for outreach drafts, supplier comparisons and weekly strategy.
- **Deterministic code, not AI,** for arithmetic, filtering, profit, VAT, stock and scheduling (already the case: the finance engine and weekly insights agent cost £0).
- No router, no second provider, no open-source hosting for now. `src/lib/ai/generate.ts` is the single door; adding another provider later means one new adapter and a verified price row, not changes to agents.

Why Anthropic first: it is the only provider whose official pricing, rate-limit and billing pages I could read in this environment (`platform.claude.com`); the models already follow our brand-voice and structured-output instructions well; one invoice. This is a **cost and verifiability** choice, not a claim that it is the best model for every task.

## Verified (official Anthropic pricing page, read 8 Dec 2026), USD per million tokens
| Model | Input | Output | Notes |
|---|---|---|---|
| Haiku 5.5 | 0.10 | 0.50 | prompts over 100k tokens: 0.50 / 2.50 |
| Sonnet 5.5 | 2 | 10 | |
| Opus 5.5 | 4 | 20 | not needed |
| Web search tool | $10 per 1,000 searches | | only if a workflow needs live search |
Batch processing is 50% cheaper (not used yet). Minimum credit purchase $5; no free credits for new accounts. Rate limits (Start tier, Haiku 5.5): about 4,000 requests/min, which is far above anything we need; Start-tier monthly spend ceiling is $500, irrelevant to us.

## NOT verified (say so before relying on it)
- **Data handling and training terms** are not stated on the pricing page. Read Anthropic's commercial terms and privacy centre before sending any customer data. Until then agents are only given catalogue, aggregate and public information, never customer names, emails or addresses.
- **OpenAI** (GPT-5.4 mini about $0.75/$4.50, nano $0.20/$1.25 per million), **Google Gemini** (3.5 Flash-Lite about $0.30/$2.50; its free tier reportedly lets Google use your content to improve products, which rules it out for business data), **Mistral** (EU-hosted, Large 3 about $0.50/$1.50) and **DeepSeek** (direct API processed in China: not for business or customer data) are from search snippets only; their official pages are outside this sandbox's network allowlist. Treat as indicative.
- Whether UK VAT is added to API invoices, and your card's foreign-exchange fee.
- Structured-output and tool-calling pricing: we use plain JSON validated by our own checker, which adds no fee.

## What £5 to £10 buys (arithmetic from the verified list prices; token sizes are my assumptions)
Cost shown at our deliberately high estimate rate (1 US dollar = £0.85).
| Scenario | What runs in a month | Approx. cost |
|---|---|---|
| **Low** | 4 weekly content plans, 4 founder notes, 4 finance notes, 1 review summary (Haiku, about 8k in / 3k out each) | about **£0.05** |
| **Medium** | Low, plus daily content ideas, 120 creator qualifications (Haiku), 40 outreach drafts and 4 weekly strategy notes (Sonnet), 100 support drafts (Haiku) | about **£1** |
| **High** | 500 creator qualifications, 200 outreach drafts, 400 support drafts, daily strategy, 40 supplier comparisons (Sonnet) **plus 300 web searches** | about **£10**, of which searches about £2.50 and Sonnet about £6.50 |
**Conclusion: £5 to £10 a month is ample for text AI.** The first $5 credit (about £4) would last months at Low or Medium usage. A higher budget is justified only if search-heavy research or Sonnet-heavy outreach demonstrably produces sales.

## Costs kept apart
| Item | Cost now | Notes |
|---|---|---|
| Text AI | £0 until approved | above |
| Search API | £0, disabled | Anthropic search $10 per 1,000; other search APIs unverified |
| Image generation | £0, disabled | Anthropic does not generate images; evaluate in Part 2 |
| Video generation | **£0, separate optional budget, disabled** | evaluate commercial value first |
| Scheduling | £0 (Vercel Cron; Supabase queue) | Hobby is once a day |
| Hosting | not AI cost | Vercel Hobby is non-commercial; Pro is a go-live gate, your approval needed |
| Email | not AI cost | Resend free tier today |

## What is enforced, and what is not
- **Enforced in our database** before every request: global and per-agent monthly and daily caps, per-run cap, request limit, provider cap, emergency pause, agent stop. Proven on real PostgreSQL including 20 concurrent calls. Default for every cap is £0.
- **Estimates, not invoices.** Cost is reserved at the worst case, then corrected to the real token usage the provider reports. Anthropic's console is the source of truth.
- **Billing alerts are not hard caps.** Anthropic prepaid credit is a natural ceiling: do **not** enable auto-reload, and set a monthly spend limit in the console as a second fence.

## Exact steps to connect (about 10 minutes; do these only when you approve)
1. Create an account at **console.anthropic.com** (separate from claude.ai) with `support@yaqeencollective.com`.
2. Settings → Billing: buy **$5** credit. **Leave auto-reload off.** Settings → Limits: set a monthly spend limit (suggest $10).
3. Settings → API keys → Create key, name `yaqeen-production`. Copy it once.
4. Vercel → project → Settings → Environment Variables → `ANTHROPIC_API_KEY`, value the key, **Sensitive**, **Production only** at first. Redeploy. Never paste the key into chat or GitHub.
5. `/admin/agents`: overall monthly **£8**, daily **£1**; open **Content drafts**: monthly **£3**, daily **50p**, per run **20p**, allow `claude-haiku-5-5`, level 1, **Switch on**, then **Run now**.
6. The status shows **Connected** only after that first request really succeeds. Until then it says "Key added, not yet proven".
What it will do: read the product catalogue, draft up to 7 posts (real products only, no prices, no hype), and file each as an approval bound to its exact text. Nothing is posted.

## Decision needed from you
Approve: (a) Anthropic as the provider, (b) the $5 credit purchase and (c) the limits above. Or say "start smaller/bigger".


## Update 8 Dec 2026: founder approval and verification (Finalise Part 1)
**Approved by the founder:** Anthropic as the initial provider in principle; a one-off credit purchase of at most $5; automatic top-up off; Haiku 5.5 as the default; Sonnet 5.5 and everything dearer disabled; paid web search, image and video generation disabled. Maximum limits: overall £8 a month and £1 a day; Content agent £3 a month, 50p a day, 20p a run. These are ceilings, not targets: four weekly content packs cost a few pence.

**Verified (search results of Anthropic's own pages, 8 Dec 2026):** Anthropic's Commercial Terms say Anthropic may not train models on Customer Content from the API; standard retention for API users is 30 days; Zero Data Retention exists for eligible commercial organisations (eligibility for a small account is **not** verified). Consumer-plan training settings do not apply to API use. Prices are unchanged from the table above (Haiku 5.5 $0.10 in and $0.50 out per million tokens). Model identifier used in code: `claude-haiku-5-5`. **Still unverified:** the full text of the data-processing terms (read them once yourself before any customer data goes to a model; today agents receive only catalogue and aggregate data), whether UK VAT is added to invoices, and your card's foreign-exchange fee.

**Why Haiku 5.5 is the best value here:** the content pack is about 2,500 tokens in and 2,000 out, which costs well under one penny at Haiku prices; Sonnet would cost twenty times more for a task whose quality is controlled by our own deterministic rules (no invented products, no stock or price claims, status-gated calls to action) and your approval. Cheaper alternatives (OpenAI mini and nano, Gemini Flash-Lite, Mistral) are a few pence a month apart at our volume, add a second vendor and a second set of terms to verify, and Gemini's free tier reportedly lets Google use content to improve products, which rules it out for business data. A second provider is justified only if Anthropic becomes unreliable or dearer.

### Connection steps (the only part only you can do)
1. Open https://platform.claude.com and create or sign in to the account (use the business email, not a personal one).
2. **Billing** (https://platform.claude.com/settings/billing): buy **$5** of credit. Make sure **auto-reload is OFF**.
3. **API keys** (https://platform.claude.com/settings/keys): create a key named `yaqeen-production`. Copy it once.
4. Vercel → project yaqeen-collective → Settings → Environment Variables → add `ANTHROPIC_API_KEY`: paste the key, tick **Sensitive**, select the environment you are testing in (Preview for the staging branch now; Production at launch). Redeploy that environment.
5. Sign in at `/admin/agents`: check global limits (£8 a month, £1 a day) and the Content agent (Active, £3 a month, 50p a day, 20p a run, model `claude-haiku-5-5`), then press **Run now** on the Content agent. The first real model run appears in the approval centre with tokens, cost and model recorded. "Connected" shows only after that first successful call.
Never paste the key into chat, an issue, or a file in the repository.

**Refinements (8 Dec, final approval):**
- **Two keys where practical.** In step 3 create `yaqeen-preview` now and a separate `yaqeen-production` key later, so a leaked preview key can be revoked without touching the live shop. Both draw on the same prepaid balance (the $5), so the balance itself is the hard stop; our own caps in step 5 stop spending earlier.
- **Hard stops, in order:** the app's database spend guard (refuses a call that would pass £1 a day, £8 a month, the Anthropic £4 cap, Content's 50p a day or 20p a run), then your prepaid balance (calls fail when it is empty). Auto-reload stays off, so nothing ever tops up by itself. Credits expire after one year and are non-refundable. Whether Anthropic's console offers its own workspace spend limit was not verified; if you see one under Settings → Limits, set it to $5.
- **The Content agent is paused until the key works.** After step 4, tell me and I will set it to Active for manual, draft-only runs (scheduling and every other agent stay paused), or switch it on yourself in `/admin/agents`. The first real run is then yours to press; I record the model, tokens, cost and output it shows and report quality honestly.
- **Data handling.** Agents receive only catalogue text and aggregate figures. Do not add customer names, emails or order contents to any prompt until you have read Anthropic's current data-processing terms yourself.
