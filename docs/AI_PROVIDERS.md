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
