# Railway compatibility trial (isolated, no spend, no migration)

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
