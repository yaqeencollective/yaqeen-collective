> **Superseded 18 Dec 2026 by `docs/HOSTING_DECISION.md`** (fresh official pricing, local Cloudflare test, measured Railway sizing, options A/B/C). The table below is kept as history.

# Hosting: can Yaqeen run for less than Vercel Pro?

Prepared 8 Dec 2026. **Nothing was deployed to any alternative host.** Compatibility below comes from inspecting this repository and from provider documentation read through search results (the sandbox cannot open most provider sites, so prices are list prices and several are second-hand; every figure that matters must be re-read on the provider's own page before buying). The only thing actually *tested* is that this build runs under a plain Node server (`next build && next start`), because every browser suite in `tests/e2e` runs that way.

## What the repository needs (inspected)
| Need | Where it shows up | Consequence for a host |
|---|---|---|
| Next.js 16.4.6, App Router, **`cacheComponents: true`** and partial prefetching | `next.config.ts` | Needs a host that runs the full Next.js server features. Cache Components is new; adapters lag it |
| React 19.3 `<ViewTransition>` (shared product-image morph) | `DESIGN.md` 13 | Client-side; any host |
| `next/image` with AVIF and WebP, remote patterns for Supabase Storage | `next.config.ts` | Needs the Node image optimiser (sharp) or a paid image service |
| Server routes: Stripe webhook (raw body, signature), checkout, admin APIs with the service-role key, forms | `src/app/api/*` | Needs server runtime with secrets; Node APIs |
| **No `middleware` or `proxy` file** | none in `src/` | Removes the main Cloudflare adapter limitation (Node-runtime middleware is not supported there) |
| Scheduled agents | `vercel.json` cron calls `/api/cron/agents`; the work itself is queue-based in Postgres (`ai_jobs`) | Scheduler is replaceable: anything that can send one authenticated HTTP request works (see `docs/CRON_SETUP.md`) |
| Long route | `maxDuration = 60` on the agents route | Vercel-specific setting; a Node server ignores it, Workers limit CPU not wall time |
| Platform coupling | `VERCEL_ENV` read in 6 files (`seo.ts`, cron, events, commerce, reviews-source, `next.config.ts`) | **On another host set `VERCEL_ENV=production`**, otherwise `/api/events` refuses analytics. `isIndexable` treats an unset value as indexable, which is correct for production |
| Hero video, product photos | `public/media`, local files | Static files; any host. A container serves them itself (no global CDN) unless Cloudflare's free proxy sits in front |

## Options
Prices are USD or EUR list prices, excluding VAT, from search results on 8 Dec 2026.

| Option | Monthly cost | Runs this build? | Real trade-offs |
|---|---|---|---|
| **Vercel Pro** | $20 (one seat, $20 usage credit included; usage beyond it on demand) | **Yes, it is the platform the build was made for.** Preview deployments already work on it | Highest fixed cost of the set. Needed anyway for commercial use (Hobby is non-commercial). Zero migration risk |
| **Railway (Hobby)** | $5 subscription applied to usage; a small always-on Next server is plausibly $5 to $10 (estimate, not measured) | **Very likely**: it runs a normal Node server, which is the one thing proven here | No preview-per-branch as polished as Vercel; no edge CDN (UK-only customers, so low impact); you own deploy config and the cron trigger |
| **Render** | Web service from about $7 (512 MB) per third-party sources; 512 MB is tight for Next 16, a 2 GB instance is nearer $25 | Likely | Cold starts on cheap tiers (unconfirmed); cost converges on Vercel once sized properly |
| **Hetzner Cloud VPS** | About EUR 5 to 6 plus EUR 0.50 for IPv4 after the 15 June 2026 price rise; stock for the cheapest plan has been reported as unavailable. Sources disagree, check Hetzner | Yes (full control) | **You are the operations team**: TLS, patching, deploys, backups, uptime, DDoS, log shipping. Cheapest compute, highest hidden cost in your time. Not recommended while the founder works full-time |
| **Cloudflare Workers** (OpenNext adapter) | $5 minimum on the paid plan; the free plan's 10 ms CPU per request is not realistic for server rendering | **Unproven.** Adapter claims Next.js 16 support; `use cache` is listed as experimental; Cache Components is not confirmed; image optimisation and the bundle-size limit for this app are unverified. Cloudflare itself now points new apps to a different framework tool (vinext) | Cheapest at scale and excellent edge network, but the largest risk of subtle breakage in checkout and the agents. Would need a full test pass |
| Netlify, Fly.io, others | Not assessed in depth | Unknown | Similar cost to Railway or Render; no reason to add a fourth option |

## Recommendation (best value, not lowest sticker price)
1. **Launch on Vercel Pro.** About $20 a month (about £17 at our conservative rate, about £20 if UK VAT is added and cannot be recovered, which is unconfirmed). It is the only option where *everything* in this repository is known to work: previews, Cache Components, the image optimiser, view transitions, cron. It keeps the founder's time at zero and leaves the stated core target of £20 to £25 intact.
2. **Do not move to save about £10 a month now.** The saving (about £120 a year) is smaller than one afternoon of debugging a checkout or webhook problem on an untested host.
3. **If you still want the saving, the credible path is Railway Hobby**, and only as a measured trial *before* launch: deploy this branch, set `VERCEL_ENV=production`, point the Supabase scheduler at it (`docs/CRON_SETUP.md`), run `npm run e2e -- journey` and the Stripe test-mode purchase against it, compare Lighthouse. If everything passes and the bill stays under about $10, switch. This needs the founder's go-ahead because it creates an account.
4. **Do not use Hetzner or Cloudflare Workers for this business at this stage.**
5. **The database stays on Supabase wherever the site runs** (see `docs/BACKUP.md`); changing the web host does not touch data.

## Upgrade trigger
Buy Vercel Pro when the first real order is about to be taken (live Stripe, production domain). Until then previews on Hobby are pre-launch development, not trading.
