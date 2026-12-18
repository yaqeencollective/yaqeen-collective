# Production environment plan and read-only verification (16 Dec 2026)

> **18 Dec 2026:** the founder declined the Vercel Pro and Supabase Pro upgrades at this stage. The cost recommendations below are superseded by the assessment in `docs/MASTER_ROADMAP.md` (row 1.19). The variable list, verification table and cutover notes remain valid.

Nothing here was changed. Everything below was read from the live providers today. No paid resource was created, DNS is untouched, Stripe is test mode only.

## Verified today (read-only)
| System | Observed | Level |
|---|---|---|
| Supabase `pfeabqpmnkjlfrkwynpc` (eu-west-2) | ACTIVE_HEALTHY, Postgres 17. Security advisor: one warning only, leaked-password protection off (a Supabase Pro feature; admin sign-in is by email link so passwords are not used). | live read |
| Supabase hibernation | **The project hibernated on 16 Dec and SQL/REST failed until it was restored.** This is the free-tier behaviour. A shop that is quiet overnight can show customers errors on the first request. **Upgrade to Supabase Pro ($25/month, no pausing, 7-day backups) before taking real orders.** | observed |
| Resend | `yaqeencollective.com` verified, sending enabled, eu-west-1, tracking off. | live read |
| Stripe | One account: "Yaqeen Collective sandbox" (test mode). One webhook endpoint (preview URL, 5 events: checkout.session.completed, async_payment_succeeded, async_payment_failed, expired, charge.refunded). **No live account is connected to this assistant and no live webhook exists.** | live read, test mode |
| Vercel | Project on Hobby (non-commercial). Production target has only `COMMERCE_PROVIDER`. Preview branch has the full set. Latest preview deployments READY. No custom domain. | live read |

## Production variables to create at cutover (names only; values never in git or chat)
| Variable | Public? | Where the value comes from |
|---|---|---|
| `COMMERCE_PROVIDER=supabase` | no | typed in Vercel, Production |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | yes (by design) | same as Preview |
| `SUPABASE_SERVICE_ROLE_KEY` | **secret, server only** | Supabase dashboard, Vercel dashboard |
| `NEXT_PUBLIC_SITE_URL=https://yaqeencollective.com` | yes | typed |
| `STRIPE_SECRET_KEY`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | secret / public | **test keys first**; live keys only after your approval to go live |
| `STRIPE_WEBHOOK_SECRET` | **secret** | a NEW production endpoint on `https://yaqeencollective.com/api/stripe/webhook` (not the preview one, no bypass token) |
| `RESEND_API_KEY`, `EMAIL_FROM`, `ADMIN_ALERT_EMAIL` | secret / no / no | Resend, typed |
| `RATE_LIMIT_SALT` | secret | random string |
| `CRON_SECRET`, `ANTHROPIC_API_KEY` | secret | **Phase 2 only**, not needed to take orders |

I did not add any of these now: Production only builds when `main` is merged (needs your approval), so partial values would sit idle, and secrets must go in through the Vercel dashboard. When you are ready, `request_credential` can take each secret without it passing through chat.

## Vercel Pro
Hobby is non-commercial, so Pro is required before real sales. Last verified price (7 Dec, `docs/COSTS.md`): **$20/month for one deploying seat**, $20 usage credit included, extra usage on demand. **The final monthly cost is not re-confirmed today**: the assistant cannot read the checkout page and its tools cannot purchase a plan. Confirm the total (seat count, tax) on the Vercel billing page and tell me; I will not buy anything.

Recommended launch spend: Vercel Pro about $20 plus Supabase Pro $25, about $45 a month (roughly £34-36). Resend stays free (3,000 a month) until volume needs more.

## Domain cutover and rollback
Exact steps and the ordering for keeping Google Workspace and Resend DNS records are in `docs/DOMAIN_CUTOVER.md` (lower TTL to 300 s 24-48 h before; rollback is changing the records back, minutes later). Do not start until: Vercel Pro active, Production variables set, stock counted, policies approved, one real test order and refund done on the production URL with live keys, and you say go.

## Making the GitHub repository private
Steps and consequences are in `docs/REPO_PRIVATE.md`. Notes from today: the repository belongs to a personal GitHub user account (not an organisation), which is the case where Vercel's GitHub integration keeps working for a private repository; push protection and secret scanning become a paid add-on on private repositories (decide in step 4 of that file). A 132-commit history scan found no credentials. Keep the standing rules (no credentials, backups or customer data in the repo) until you have done it and I have verified it read-only.
