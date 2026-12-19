# Railway compatibility trial (isolated, no spend, no migration)
> **18 Dec 2026:** this is now the recommended path. Start with step 1 of the migration steps in `docs/HOSTING_DECISION.md`; the pass/fail list below is the test. Measured locally: the production server needs about 212 MB RAM.

Prepared 8 Dec 2026. **Nothing has been deployed to Railway.** Decision for now: **stay on Vercel** for development and previews, do not buy Vercel Pro yet, and upgrade to a plan that permits commercial use before launch or any genuine order (Vercel's Hobby plan is non-commercial). Nothing in this file changes DNS, moves the website or buys anything.

## Is the trial worth doing?
Possible saving: about £10 a month (Vercel Pro about $20 against a small Railway service, which is an estimate, not a measurement). The cost is real: you give up Vercel previews per branch, its image optimiser and cache handling are known to work with this repo and are untested elsewhere, and you would own uptime for the shop. **My recommendation: stay on Vercel unless the trial below passes every line.** A saving of £10 a month does not justify risk to checkout. The trial itself costs nothing.

## What the trial costs (from Railway's documentation via search; re-check on the pricing page)
- New accounts get a **one-time $5 trial credit, valid 30 days, no card required**, then fall back to a Free plan with about **$1 a month** of credit. Services on the Free plan sleep when idle, so the Free plan cannot host the shop.
- Some accounts start as a **Limited Trial**, which can block deployments until verified (railway.com/verify) or until upgrading. If that happens, stop. Do not upgrade to Hobby ($5 a month) without your approval.
- A small always-on Next.js server uses a few dollars of credit a month, so $5 covers a short test, not a month of running.

## Isolation rules (so the trial cannot touch the live shop)
1. A **separate Railway project**, deployed from the branch `claude/youthful-edison-vkgmg0` by GitHub integration (read-only repo access). No custom domain, no DNS change: use the generated `*.up.railway.app` address.
2. `VERCEL_ENV=preview`: the site is `noindex`, the agent scheduler route stays closed, analytics refuses events. Production-only behaviour (indexing, cron, events) is covered by unit tests and re-checked only on the real launch host.
3. **Stripe test-mode keys only** (never live). Supabase: the existing project, with `COMMERCE_PROVIDER=supabase`; there are 0 orders, so no customer data is at risk. Do not copy `ANTHROPIC_API_KEY` or `CRON_SECRET` to the trial: the trial must not be able to spend or schedule anything.
4. Do not paste secrets into chat. Set them in Railway's Variables panel; Railway's reference variables keep them out of logs.
5. Delete the Railway project when the test ends.

## Settings
- Build: `npm ci && npm run build`  ·  Start: `npm run start -- -p $PORT` (Next 16, Node 22).
- Variables (names only, values from your own password manager): `NODE_VERSION=22`, `COMMERCE_PROVIDER=supabase`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `STRIPE_SECRET_KEY` (test), `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` (test), `STRIPE_WEBHOOK_SECRET` (a test-mode endpoint pointing at the trial URL), `NEXT_PUBLIC_SITE_URL` (the trial URL), `VERCEL_ENV=preview`.

## Pass / fail checklist (all must pass to even consider moving)
| # | Check | How | Pass if |
|---|---|---|---|
| 1 | Builds | Railway build log | Succeeds without code changes, in under 10 minutes |
| 2 | Images | open a product page | Photographs optimise and render (the repo serves local files through next/image) |
| 3 | Journey | `E2E_BASE=<trial url> npm run e2e -- journey layout resilience` | No failures beyond the documented honest 503s |
| 4 | Test purchase | Stripe test card on the trial | Order written by the webhook, stock committed, confirmation email path unchanged |
| 5 | Webhook retries | stop the service briefly, then pay | Stripe retries and the order lands once (idempotent) |
| 6 | Cold behaviour | leave idle 30 minutes, load | No sleep or multi-second cold start on a paid plan |
| 7 | Speed | Lighthouse mobile on `/` and a product page | Within 5 points of the Vercel preview |
| 8 | Logs and rollback | trigger a bad deploy | You can see the error and roll back in under 5 minutes |
| 9 | Cost | Railway usage page after 7 days | Projected monthly cost under about $7 |

If any line fails, the answer is "stay on Vercel" and the project is deleted. If everything passes, bring me the results and the cost projection; moving anything, changing DNS and buying a plan still need your explicit written approval, and the scheduler, Stripe webhook and Supabase URLs would have to be repointed in one planned session with Vercel left running as the fallback.

## Terms re-checked 9 Dec 2026 (search of Railway's docs; pages disagree in places, so confirm on railway.com/pricing before acting)
Sources: [plans](https://docs.railway.com/pricing/plans), [free trial](https://docs.railway.com/pricing/free-trial), [free plan](https://docs.railway.com/pricing/free-plan.md), [pricing FAQs](https://docs.railway.com/pricing/faqs).

| Plan | Price | Includes | Matters for Yaqeen |
|---|---|---|---|
| Trial | one-time $5 credit, no card | 30 days (per earlier reading) | Enough for a short compatibility test; can start as "Limited Trial" (deploy blocked until verified) |
| Free | $0 | about $1 usage a month (one page says $5) | Sleeps when idle, no custom domain or cron: **not suitable** for a shop |
| Hobby | $5 a month, which counts toward $5 of usage | custom domains (about 2), cron jobs (about 50), always-on | The realistic minimum; usage above $5 is billed |
| Pro | $20 a month minimum usage | more replicas, longer image retention | Same price as Vercel Pro, so no saving |

**Realistic cost, not the advertised one.** Hobby's $5 covers the first $5 of CPU, memory, egress and storage. A Next.js 16 server kept always on typically uses more than that once it serves real traffic, plus egress for photographs and the hero video that Vercel's CDN currently absorbs. I would plan **$8 to $15 a month**, a measurement the trial would have to produce (checklist line 9). Against that, today's Vercel cost is **£0 on Hobby**, which Vercel does not permit for commercial use, so the comparison that matters is Railway Hobby ($8 to $15) against Vercel Pro (about $20 plus usage): a saving of **roughly $5 to $12 a month, i.e. about £4 to £9, not a certain £10**.

**What you would lose or have to rebuild on Railway:** Vercel's global edge CDN and image optimiser (Railway serves from one region and Next's optimiser would run on your own CPU), per-branch preview URLs with Deployment Protection, instant rollback, built-in cron (Railway cron jobs exist but our scheduler would be re-wired; pg_cron is the planned scheduler anyway), and `VERCEL_ENV`-based behaviour (set `VERCEL_ENV` by hand). Maintenance rises slightly (Node version, memory limits, restarts).

**Can I run the trial from here? No.** There is no Railway connector or credential in this session, and creating a Railway account and project needs you. Nothing was deployed, nothing was purchased. When you are ready: create a Railway account (no card), start a project from this repository's dev branch, give it the variables listed above, and send me the generated `*.up.railway.app` address; I will run the checklist against it. If Railway asks for a card or shows "Limited Trial", stop and tell me; Hobby at $5 a month is the minimum expenditure and needs your approval.

**Recommendation today: stay on Vercel.** The saving is small and unproven, the move adds work and risk, and launch is not imminent. Revisit when the shop is about to take real orders and Vercel Pro would otherwise be bought.

**Related finding (9 Dec 2026):** making the GitHub repository private (`docs/SECURITY_REVIEW.md` section 3) is compatible with Vercel Hobby only because the repository sits in a personal account; Railway's GitHub integration is documented to deploy private repositories (not re-verified per plan).

## Commercial use: what Railway's own text says (re-read 18 Dec 2026)
- **Terms of Service (effective 20 Apr 2026):** "You will only use the Services for your own internal, personal, and/or business use, and not on behalf of or for the benefit of any third party." Selling your own products on your own site is business use of your own. No clause limits Hobby to non-commercial use, and none was found in the fair-use policy.
- **Railway's pricing pages** describe Hobby as "for indie hackers and developers to build and deploy personal projects" and "for hobbyist developers building side projects", Pro as for "professional developers and their teams shipping to production", and the FAQ says "if you are supporting a commercial application, we highly recommend you upgrade to the Pro plan for higher resource limits and priority support".
- **Conclusion: not explicitly confirmed.** The Terms permit business use on any plan; the plan descriptions and FAQ steer commercial apps to Pro ($20 a month, which would make Railway about as dear as Vercel Pro). A written answer from Railway is needed before real orders. Draft (send it yourself from the business email; I have not sent anything):
> Subject: Is commercial e-commerce hosting permitted on the Hobby plan?
> Hello, I run a small UK online clothing shop (Next.js, Stripe Checkout, Supabase). I plan to host the live storefront on the Hobby plan. Your Terms allow "internal, personal, and/or business use", but the plan pages describe Hobby for personal projects. Please confirm in writing that hosting a commercial storefront taking real payments is permitted on Hobby, or tell me which plan you require. Thank you.
- **If Railway says no:** the fallbacks, in order, are Railway Pro (about £19 with VAT), Render $7 a month (512 MB, little headroom) or Vercel Pro. All cost more, so Option A depends on this answer. Do not buy anything until it arrives.

## After you deploy the trial
Run `node scripts/check-deployment.mjs https://<trial>.up.railway.app` (read-only, 19 checks). Then do by hand and tick below: Stripe test purchase against the trial URL (create a test-mode webhook endpoint for it; I can add that endpoint through the Stripe test connector once you give me the URL), confirmation email arrives, upload one photo in `/admin/media`, sign in to `/admin` with your email link (add the trial URL under Supabase, Authentication, URL configuration, redirect URLs), place the scheduler call (`docs/CRON_SETUP.md`). Recovery and monitoring: `docs/RECOVERY.md`.


## Resume point (19 Dec 2026): what is ready and what the next session does first
- **Connection status:** `backboard.railway.com` is allowed in the environment and reachable (HTTP 200), but **no Railway token is saved**: the secure credential card was refused twice ("this session is too long to save it"). The token must be added in the environment settings, then a new session started.
- **Ready in the repo:** `railway.json` (Railpack, `npm ci && npm run build`, `npm run start -- -p $PORT`, health check `/api/health`, restart on failure), `ops/backup/Dockerfile` (a subfolder, so Railway's "root Dockerfile wins" rule does not hijack the web build), `scripts/check-deployment.mjs`, `docs/RECOVERY.md`.
- **First actions of the next session (all by API, no founder steps):** verify auth with `{ me { id } }` or `{ apiToken { workspaces { id name } } }` (the token is injected by the proxy, never printed); create project `yaqeen-trial`; connect the GitHub repo and branch `claude/youthful-edison-vkgmg0` (the Railway GitHub app must be installed on the repository: if it is not, that is the one browser step for the founder); set variables from `docs/PRODUCTION_ENV_PLAN.md` (server-side only, test Stripe keys, `VERCEL_ENV=production`, `NEXT_PUBLIC_SITE_URL` = the Railway domain for the trial); generate a Railway domain; set the usage limit; run `node scripts/check-deployment.mjs <railway-url>`; add a Stripe test-mode webhook endpoint for the Railway URL; run a test checkout, a stock check, an upload, a magic-link sign-in, the cron route with `CRON_SECRET`, and measure memory and CPU.
- Vercel stays untouched as the fallback throughout; no DNS, live payment or purchase.

## Manual deploy, no API token needed (19 Dec 2026)
One browser sitting of about 10 minutes replaces the API route (the GitHub app install is the only part that needs your sign-in):
1. Open https://railway.com/new and click **Deploy from GitHub repo**. If asked, click **Configure GitHub App**, choose the `yaqeencollective` account, select only `yaqeen-collective`, and click **Install**.
2. Choose `yaqeencollective/yaqeen-collective`. Open the service, **Settings**, **Source**, **Branch** and set `claude/youthful-edison-vkgmg0`. `railway.json` supplies the build, start command and the `/api/health` check.
3. **Variables** tab, add (names only here; values from your Stripe test mode, Supabase project `pfeabqpmnkjlfrkwynpc` and Resend, never pasted into chat): `COMMERCE_PROVIDER=supabase`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` (test), `STRIPE_SECRET_KEY` (test), `RESEND_API_KEY`, `EMAIL_FROM`, `ADMIN_ALERT_EMAIL`, `CRON_SECRET`, `RATE_LIMIT_SALT`, `VERCEL_ENV=production`.
4. **Settings**, **Networking**, **Generate Domain**; then set `NEXT_PUBLIC_SITE_URL` to that `https://...up.railway.app` address and redeploy. **Settings**, **Usage**, set the limit to about $8.
5. Tell me the URL. I run `node scripts/check-deployment.mjs <url>` and the browser, checkout (test mode) and email checks from there. The Stripe webhook endpoint for the new URL is created through the Stripe connector, which works.
Vercel stays live and untouched throughout.
