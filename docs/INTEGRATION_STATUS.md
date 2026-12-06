# Integration status and activation path (Part 4B, 6 Dec 2026)

Audited from inside the Claude Code cloud session. **Result: no external business service is connected to this session, and none can be configured from it until the owner connects the official connectors.** Nothing was changed on any external service. This page is the exact state and the shortest route from here to a live shop.

## What this session can and cannot reach

| Capability | State | Evidence |
|---|---|---|
| Connectors installed in the claude.ai org | **Figma only** | `ListConnectors` |
| Official connectors that exist in the directory but are **not installed** | Supabase, Vercel, Stripe, Resend, Cloudflare, Shopify | `SearchMcpRegistry` |
| Supabase / Vercel / Stripe CLIs | not installed (`supabase`, `vercel`, `stripe` absent) | `command -v` |
| Outbound network | limited allowlist; `supabase.com`, `api.supabase.com`, `mcp.supabase.com`, `api.stripe.com`, `vercel.com`, `api.resend.com` all unreachable | `curl` probes; `get_environment` |
| MCP hosts | allowed (`allow_mcp_servers: true`), so an installed connector would work | `get_environment` |
| GitHub | repository push works through the session's own access; `gh auth status` reports a failed login for the token although pushes succeed (known harness quirk, REST only) | git push, `gh auth status` |
| Secrets in this environment | none saved (`network_secrets: []`, no provider env vars) | `get_environment` |
| Vercel preview | answers 302 to Vercel login (Deployment Protection) | `curl` |

I did not try to work around any of this (no scraping logins, no token guessing, no network allowlist edits for provider APIs).

## Integration matrix

| Platform | Account / connection today | Official route | Permissions needed | I can do automatically once connected | Needs you | Cost | Verified |
|---|---|---|---|---|---|---|---|
| **GitHub** | Repo exists, pushes work | already working | repo `yaqeencollective/yaqeen-collective` only | all commits, branches | nothing | free | yes (push) |
| **Vercel** | Project exists, previews build from the branch; plan unknown; preview protected | Vercel connector (OAuth): list projects, deployments, logs | read first | read deployments/build logs/runtime errors, confirm the preview built the latest commit | Connect connector; turn off protection for previews **or** share a link (see below); enter env vars in Vercel (connector tools shown are read-only) | Pro $20/month if commercial (Hobby is non-commercial) | no |
| **Supabase** | Not known to exist (docs say none created) | Supabase connector (OAuth): list/create projects, run SQL, apply migrations, security advisors | one organisation/project; ask for read-only first | verify project ref, check for existing data, backups, apply 001-008, run security advisor, run `inventory_integrity()`, create admin row, seed catalogue, create buckets | Connect connector and choose the project; approve creating a project if none; approve production migration; create your admin user (password stays with you) | Free to start; Pro $25/month for backups | no |
| **Stripe** | Account status unknown (Shopify Payments was used) | Stripe connector (OAuth) or a restricted **test** key via the secure credential form | start in test mode / sandbox, restricted key | create test products/prices only if needed, create the webhook endpoint, send test events, inspect payments | Identity/business verification, bank details, switching to live. Test mode needs none | no monthly fee; 1.5% + 20p UK standard cards | no |
| **Resend** | Account status unknown | Resend connector (OAuth) or a send-only API key via the credential form | sending access, one domain | add the domain, read the DNS records it requires, send test mail to isolated addresses | Add the DNS records at your DNS host (I do not touch DNS); approve | free tier: 3,000/month, 100/day | no |
| **Shopify** | Store exists (exports not taken) | Shopify connector (authless MCP listed) or Admin exports | read-only | read products/customers/orders to compare with the catalogue (read-only) | Take the exports in `docs/SHOPIFY_EXIT.md`; never cancel before Gate A | current plan | no |
| **Domain / DNS host** | Unknown (Cloudflare or registrar) | Cloudflare connector only if DNS is on Cloudflare | read DNS first | snapshot all records for rollback | Tell me where DNS is hosted; any change is yours to approve | n/a | no |
| **Google Workspace** | Existing mailboxes (per your brief) | no connector installed; none needed to launch | n/a | nothing | Confirm `support@yaqeencollective.com` is a real mailbox | already paid | no |
| **Judge.me** | App on Shopify | CSV export (no MCP found) | n/a | import prepared (`shopify-import.mjs reviews`) | Export the CSV | n/a | tooling tested on synthetic data |
| **Search Console / Merchant Center** | Unknown | none needed for launch | n/a | sitemap and feed are ready | Verify the domain after cut-over | free | later |
| **TikTok Shop / Meta / Instagram** | Social links only; no integration in repo | later (Steps 24-33) | n/a | none now | none now | n/a | not started |

## The shortest path (you do 1-5 once; I do everything after)

1. **Connect connectors** at claude.ai → Settings → Connectors: **Supabase**, **Vercel**, **Stripe**, **Resend**. Each opens a browser OAuth approval. Choose the Yaqeen project/organisation only; for Stripe choose the test/sandbox environment. Check each connector's permission toggles and turn off anything that writes if you want a read-only start. (I could not verify what scope options each connector offers before it is connected.)
2. **Start a new session** on this repo (connectors are read at session start).
3. **Preview access** (pick one): Vercel → Project → Settings → Deployment Protection → set Vercel Authentication to "Only production deployments"; or create a Shareable Link and paste it. A scoped "Protection Bypass for Automation" secret is supported by the test tooling (`E2E_BYPASS_TOKEN`, sent only to our origin) but this session has no safe channel to receive it, so I do not recommend it here.
4. **Tell me** if a Supabase project already exists (name or reference), where DNS is hosted, and whether the Stripe account exists.
5. **Approve** (when I ask, with the exact project reference in front of you): creating/using the Supabase project and applying the migrations.

After 1-5 I will, in that order, and stop to ask only at the marked approvals: verify the Supabase project is empty or note what it holds → apply 001-008 with the connector → run the security advisor and `inventory_integrity()` → seed the catalogue (dry run, then apply) → set up Storage buckets → connect the founder dashboard sign-in and test it with your account → Stripe test checkout and webhook → Resend domain test to isolated addresses → deployed-preview browser run → health check with `--url`.

Secrets: I will never ask for a password, and nothing is pasted into chat or git. Where a key is unavoidable (for example a Stripe test secret for Vercel), you enter it in Vercel's own page, and I verify with `npm run env:check` that it is *configured* (it prints only set / missing / test vs live, never a value).

## Tooling added in this step (committed, tested)

| Tool | Purpose |
|---|---|
| `npm run env:check -- --target preview|production` | Variable inventory per environment: configured or missing, Stripe test vs live, Supabase project host. Fails if a live Stripe key is in preview/development, a secret has a `NEXT_PUBLIC_` name, Stripe keys mix modes, a test-only variable is in production, or the service key equals the anon key. `tests/env-check.test.ts` |
| `E2E_BYPASS_TOKEN` (browser suites and `npm run health -- --url`) | Optional scoped Vercel automation-bypass header, sent only to the deployment's own origin |
| `npm run health -- --url <preview>` | Now reports clearly when a deployment is behind Vercel login instead of a stack of failures |

## Environment-variable inventory (names only)

| Variable | Kind | Development | Preview | Production |
|---|---|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | public | optional | preview URL or unset | `https://yaqeencollective.com` |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | public | staging project | **staging project** | production project |
| `SUPABASE_SERVICE_ROLE_KEY` | **secret** | staging | staging | production |
| `COMMERCE_PROVIDER` | config | local | supabase | supabase |
| `STRIPE_SECRET_KEY`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | secret / public | test | **test only** | test until launch, then live |
| `STRIPE_WEBHOOK_SECRET` | **secret** | test endpoint | test endpoint | one per endpoint |
| `RESEND_API_KEY`, `EMAIL_FROM` | secret / config | unset | unset or test domain | set |
| `ADMIN_ALERT_EMAIL`, `RATE_LIMIT_SALT` | config / secret | optional | optional | set |
| `NEXT_PUBLIC_ANALYTICS` | public | off | off | off until consent banner decision |
| `COMMERCE_FIXTURE`, `E2E_BYPASS_TOKEN`, `E2E_BASE`, `PG_TEST_URL` | test-only | local shell only | never | **never** |

A separate staging Supabase project for preview is recommended so previews can never touch production data (free tier allows two active projects).


## Stripe review (6 Dec 2026)
Checked against a real Stripe test-mode sandbox through the official Stripe MCP server: Checkout Session creation accepted (GBP, hosted URL, `livemode: false`). Fixed `payment_method_types` (removed by Stripe), pinned Adaptive Pricing off, added a session idempotency key and optional Stripe Tax behind `STRIPE_AUTOMATIC_TAX`. Webhook not yet exercised against Stripe; Tax not enabled. **Update (6 Dec 2026):** founder confirmed Yaqeen is not VAT-registered, so Tax stays dormant (`docs/VAT.md`); payment methods are restricted in code to cards (Apple Pay, Google Pay), Link and Revolut Pay; Checkout branding is applied (black, white, mark); `stripe` SDK upgraded to 23.2.0. Hosted-page appearance, Google Pay and the webhook remain unverified. Details and owner decisions: `docs/STRIPE.md`.


## Part 4B-2 update (6 Dec 2026): what is now genuinely connected

The Part 4B audit above described a session with no connectors. That has changed. Current state, each with its verification level:

| Platform | Connected now | What was done | Verified how | Still needed |
|---|---|---|---|---|
| **Supabase** | Yes (official connector) | Project created (London, approved), migrations 001-011 applied, advisor run, RLS/admin/inventory checks, catalogue seeded add-only | Real project; SQL role simulation (rolled back). **Not** through the running app | Service-role key into Vercel; admin Auth user; Auth URL config |
| **Vercel** | Yes (official connector) | Preview env vars set, automation bypass secret created, latest preview confirmed built (200, home) | Real deployment fetched through the connector | Three secrets; flip `COMMERCE_PROVIDER` to supabase; production env stays empty until a second project exists |
| **Stripe** | Yes (sandbox, official connector) | Test webhook registered for the preview; account is test mode only | Registration confirmed by the API; no event delivered, no payment made | Reveal `whsec_` and give it to Vercel; `sk_test_` to Vercel; allow `checkout.stripe.com` for a browser test |
| **Resend** | Connected but under-permissioned | `list-domains` refused ("requires additional permissions") | n/a | Reconnect with full access (creating and verifying a domain needs more than sending-only). DNS records are yours to add at the DNS host; Google Workspace records must be left untouched |
| **Shopify** | Needs sign-in again | `store_info` asked to re-authenticate | n/a | Re-authenticate, then exports run read-only (products, customers, orders, reviews via CSV) into `/private-exports/` (git-ignored) with dry-run import |
| **Figma** | Yes | not needed for this step | whoami earlier | none |

### Security facts worth knowing
- Sensitive Vercel variables cannot be read back by anyone, including Claude; that is why the secrets are owner entries.
- Preview and production currently share one Supabase project, so Production env vars are intentionally empty. Create a second project before launch.
- Nothing was purchased, no DNS changed, no live payments, no email sent, Shopify untouched, `main` untouched.

## Part 4B-3 update (6 Dec 2026): verified through the deployed preview

| Platform | State | Verified how |
|---|---|---|
| **Vercel** | Preview on the Supabase provider; branch-scoped secrets set; latest branch redeployed; production untouched and empty | Real deployment; a TEST product that exists only in the database rendered on the deployed product page |
| **Supabase** | App connected with the new `sb_secret_` key (works with supabase-js 2.120); migrations 001-013 applied; exact stock private (012); private exports bucket (013) | Real project, real REST API as anon, customer and admin; advisor re-run; `inventory_integrity()` clean |
| **Stripe (sandbox)** | Hosted Checkout works from the deployed site; genuine webhook delivered and processed; order and stock committed | Real sandbox, official test cards (decline and success) |
| **Resend** | Still "requires additional permissions" | `list-domains` refused again; nothing configured |
| **Shopify** | Signed in; read-only export complete except Judge.me texts, payouts, finance reports and invoices (outside the connector's scopes) | Store counts reconcile with exports and the sales report |
| **Founder sign-in** | Admin API and RLS proven with a test admin; the owner's real account is not created yet (needs the admin email and the Auth URL setting) | Test admin 200, non-admin 403, no or bad token 401 |

Test data from this session (a TEST product, two example-domain users, order #1001, holds, a waiting-list row) is labelled and removed at the end of the session; see `PROGRESS.md`.
