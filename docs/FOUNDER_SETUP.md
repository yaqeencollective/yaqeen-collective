# Founder setup checklist (one list, in order)

This is the **single** list of what only the owner can do: accounts, credentials, approvals. Everything else is already built and tested. Each row says what, where, what to give, whether it is mandatory, whether it costs money, and how to verify it worked. Costs: see `docs/COSTS.md`. Shopify exit: see `docs/SHOPIFY_EXIT.md`. Domain: see `docs/DOMAIN_CUTOVER.md`.

**Credential rule.** Never paste a key, token or password into chat, an issue, a commit or any file in the repository. Keys go only in (1) **Vercel → Project → Settings → Environment Variables** and (2) your own shell when you run a one-off script (`export …` then run). If a key is ever exposed, rotate it in the provider's dashboard straight away. Nothing below asks you to share a secret with anyone.

Legend: **M** mandatory before taking orders · **R** recommended · **O** optional · £ = costs money (indicative, verify before buying).

| # | Step | Where | What you give / do | M/R/O | £ | How to verify |
|---|---|---|---|---|---|---|
| 1 | **Shopify exports** | Shopify admin | Section "Exact exports" in `docs/SHOPIFY_EXIT.md`; store off GitHub | **M** (before cancelling) | free | Files open; customers/orders row counts look right |
| 2 | **Supabase project** | supabase.com → New project | Create in a **UK/EU region**; choose a strong database password and keep it in a password manager | **M** | free tier to start; paid plan recommended for production (daily backups) | Project dashboard loads |
| 3 | **Apply migrations 001-008, in order** | Supabase → SQL Editor | Run each file from `supabase/migrations/` one at a time (read `docs/DATABASE.md` first, especially the 008 pre-flight) | **M** | free | `docs/DATABASE.md` verification queries return the expected tables |
| 4 | **Create your admin login** | Supabase → Authentication → Users → Add user (email + a strong, unique password; the app signs in with email and password and does not enforce MFA, so protect the mailbox) | Then once in SQL Editor: `insert into admins (user_id, email) select id, email from auth.users where email = 'YOUR-LOGIN-EMAIL';` | **M** | free | Sign in at `/admin`; an unlisted user gets "not authorised" |
| 5 | **Vercel environment variables** | Vercel → Project → Settings → Environment Variables (Production **and** Preview) | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (server only, never `NEXT_PUBLIC_`), `COMMERCE_PROVIDER=supabase`, `NEXT_PUBLIC_SITE_URL`, `RATE_LIMIT_SALT` (any long random string) | **M** | free | `/admin` loads real counts; `npm run health` (below) shows "connected" |
| 6 | **Load the catalogue** | Your own terminal | `node scripts/seed-supabase.mjs` (dry run, prints the target project) then `--apply`. Add-only, never changes existing rows. Stock is **not** loaded unless you pass `--with-stock` | **M** | free | `/admin/products` lists 14 products; `/shop` renders from the database |
| 7 | **Enter SKUs and real stock counts** | `/admin/inventory` | Counts from your actual shelf. Optionally `--propose-skus` to fill empty SKUs, then edit | **M** | free | Health check: no "untracked stock" or "without SKU" warnings for live products |
| 8 | **Stripe account (test mode first)** | dashboard.stripe.com | Verify business; stay in **Test mode** | **M** | no monthly fee; per-transaction fees | Test dashboard visible |
| 9 | **Stripe keys → Vercel** | Stripe → Developers → API keys | `STRIPE_SECRET_KEY` (`sk_test_…`) and `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` (`pk_test_…`) into Vercel. **Not** the live keys yet | **M** | free | `/cart` offers Checkout instead of "Email us to order" |
| 10 | **Stripe webhook** | Stripe → Developers → Webhooks → Add endpoint | URL `https://<preview-or-site>/api/stripe/webhook`; events: `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`, `charge.refunded`. Copy the signing secret `whsec_…` into Vercel as `STRIPE_WEBHOOK_SECRET`, redeploy | **M** | free | Stripe → send a test event: dashboard shows 2xx; an unsigned request returns 400 |
| 11 | **Test-mode order, end to end** | Preview site | Card `4242 4242 4242 4242`, any future date/CVC, **your own test email**. Check: order appears in `/admin/orders`, stock fell, confirmation email (if step 13 done), a second delivery of the same event changes nothing (Stripe → resend event) | **M** | free | The checklist in `docs/OPERATIONS.md` "Test-mode run" |
| 12 | **Shipping settings** | `/admin/settings` | Real UK price, free threshold, delivery estimate (blank = none published), international on/off. Toggle **approved** | **M** | free | Bag, product page, FAQ and shipping page show the same numbers |
| 13 | **Transactional email (Resend or alternative)** | resend.com (or Brevo/Postmark) → add domain `yaqeencollective.com` | Add the DNS records the provider shows **to your existing DNS, without removing the Google Workspace records** (see below). Create an API key. Set `RESEND_API_KEY` and `EMAIL_FROM` = `Yaqeen Collective <support@yaqeencollective.com>` in Vercel | **M** for order emails | free tier covers launch volume (verify) | Provider shows domain "Verified"; send to **your own test address** only |
| 14 | **Mailbox for replies** | Google Workspace (already yours) | `support@yaqeencollective.com` must be a real mailbox or alias you read; all customer emails set it as Reply-To. Use the shared support address, **not** your personal address, in all customer-facing places | **M** | existing | Reply to a test email arrives |
| 15 | **Alert address** | Vercel env `ADMIN_ALERT_EMAIL` | Where new-order-needs-review, contact and wholesale alerts go. Defaults to `support@` | R | free | Submit the contact form on preview; alert arrives |
| 16 | **Privacy policy and Terms** | You / a solicitor | `docs/POLICY_AUDIT.md` lists what each must say. Provide the final text | **M** | solicitor optional (£) | Pages live at `/pages/privacy`, `/pages/terms`, linked in footer and checkout |
| 17 | **Returns wording** | You / a solicitor | Confirm or correct the returns policy against UK consumer law (see POLICY_AUDIT) | **M** | optional (£) | Approved text published |
| 18 | **Dispatch time claim** | You | "Dispatched in 1-3 working days" is the original Shopify claim; confirm you can meet it | **M** | free | Wording approved or edited |
| 19 | **Photography upload** | `/admin/media` | Upload originals (JPEG/PNG/WebP). The dashboard keeps the original privately and serves an optimised copy | R | free (Supabase storage allowance) | Image shows on the product page |
| 20 | **Import customers / reviews / orders** | Your terminal | `node scripts/shopify-import.mjs <customers|reviews|orders> <file>`: dry run first; `--apply` when the numbers look right | R (customers/reviews), O (orders) | free | Counts in `/admin/people` match the dry run |
| 21 | **Live Stripe keys** | Stripe → switch to live → API keys | Swap keys in Vercel. **Do this only when you have approved launch in writing to yourself.** Create a *live* webhook (new `whsec_`) | **M** at launch | per-transaction fees | One real £ order by you on yourself, then refund it |
| 22 | **Turn purchasing on** | `/admin/products`, `/admin/launch` | Each product's lifecycle/purchasable; gift boxes need `purchasingEnabled` + the box's `purchasable`. Djellaba stays Coming Soon until you validate it | **M** per product | free | Only intended products show Add to bag |
| 23 | **DNS cut-over** | Registrar | `docs/DOMAIN_CUTOVER.md`. **Do not** change DNS until the preview is approved | **M** to go live on the real domain | free | Site on `https://yaqeencollective.com`, email still works |
| 24 | **Search Console + sitemap** | search.google.com | Verify domain, submit `/sitemap.xml` | R | free | Coverage report |
| 25 | **Cancel/pause Shopify** | Shopify admin | Only after Gate A in `docs/SHOPIFY_EXIT.md` | after all above | saves money | Billing page shows the plan ended |
| 26 | **Scheduled health check** | See `docs/OPERATIONS.md` | Optional free monitoring | R | free | `npm run health` green |

## Email DNS (step 13) — read before touching DNS

You already receive mail through **Google Workspace**. Adding a transactional sender must **add** records, never replace them.

- **One SPF record per hostname.** If a Google SPF record exists at the root (`v=spf1 include:_spf.google.com …`), do not create a second one. Providers such as Resend use a *sending sub-domain* for return-path/bounce handling, so your root SPF normally stays as it is. If a provider tells you to edit the root SPF, add its `include:` to the existing record rather than creating another.
- **DKIM:** each provider gives you its own DKIM selector (a CNAME or TXT). Google's DKIM (`google._domainkey`) is a different selector and is untouched.
- **DMARC:** start with `v=DMARC1; p=none; rua=mailto:<a mailbox you read>` at `_dmarc.yaqeencollective.com`, review reports for a few weeks, then move to `quarantine`. Never jump straight to `reject`.
- **Do not change MX records.** MX decides where *incoming* mail goes (Google). Sending services do not need it changed.
- Before and after: screenshot every DNS record (rollback). Send a test to a Gmail address and to your own address, then open "Show original" and check SPF, DKIM and DMARC show PASS.
- **Do not claim email works until this passes.** The dashboard's outbox shows `queued`/`sent`/`failed` per email.

## Running the health check

```bash
npm run health                      # repository and data checks, always safe
```
With credentials in your own shell (never in a file), it also checks inventory integrity, failed webhooks, stuck emails and unshipped paid orders:
```bash
export NEXT_PUBLIC_SUPABASE_URL=...   # from Supabase → Project Settings → API
export SUPABASE_SERVICE_ROLE_KEY=...  # secret: keep it in your shell only
npm run health -- --url https://<your-site>
```

## What to expect to pay (summary; details and caveats in `docs/COSTS.md`)

Vercel, Supabase and Resend all have free tiers that cover launch volumes; the paid upgrades worth considering are Supabase Pro (backups) and Vercel Pro (commercial use is not permitted on Hobby). Stripe charges per transaction, no monthly fee. The domain and Google Workspace you already pay for. **Nothing in this checklist requires buying anything today.**


## VAT and Checkout decisions (6 Dec 2026): what is left for you
Yaqeen is **not VAT-registered**; nothing below registers it or turns tax on. Full detail: `docs/VAT.md`, `docs/STRIPE.md`.
| # | What | Where | Notes |
|---|---|---|---|
| V1 | Keep `STRIPE_AUTOMATIC_TAX` **unset** | Vercel env | Never set it without registering first |
| V2 | Switch **off** Klarna, Amazon Pay, Bacs and SEPA in the Dashboard | Stripe, Settings, Payment methods | The code already blocks them; this keeps the Dashboard honest. Keep cards, Link, Revolut Pay |
| V3 | Check Apple Pay and Google Pay on **real devices** (test mode, deployed preview) | iPhone Safari, Android Chrome | Google Pay showed unavailable in the sandbox; Chromium emulation cannot prove either |
| V4 | Checkout logo: set `STRIPE_CHECKOUT_LOGO_URL` | Vercel env | `https://yaqeencollective.com/brand/checkout-mark.png` after cutover, or a public Supabase Storage URL before. Look at the hosted page and tell us how it looks |
| V5 | Apply migration `009_vat_monitoring.sql` | Supabase SQL Editor | Needed for the VAT page's sales ledger and the VAT-per-unit cost fields. Ask Claude to do it with the connector once you approve |
| V6 | Feed the VAT monitor | `/admin/vat` | Add TikTok, wholesale, in-person and other sales monthly; import Shopify history (`scripts/shopify-import.mjs orders`); enter your 30-day expectation when you have one |
| V7 | Ask an accountant | | Which turnover figure counts for TikTok Shop, whether the thresholds changed, and when to register |


## Connected services: what is left for you (updated 6 Dec 2026, after Part 4B-3)
Done by Claude and verified on the deployed preview: the three secrets are in Vercel and work, the preview runs on Supabase, a real test purchase and webhook succeeded, exact stock is private, `checkout.stripe.com` is allowlisted, the Shopify history is exported and archived privately. What is left for you, in order:

1. **Tell Claude your admin email** (the address you want to sign in with, for example your support address). It will create your Auth user and add you to the `admins` allow-list in one step. The dashboard signs in with an emailed magic link, so you then only click the link.
2. **Supabase, Authentication, URL Configuration:** set Site URL to the preview address and add `https://yaqeen-collective-git-claude-youthful-edison-vkgmg0-yaqeen13.vercel.app/**` to Redirect URLs (no connector can edit this setting). Without it the magic link will not land on the dashboard.
3. **Reconnect Resend with full access** (claude.ai, Settings, Connectors; sending-only cannot create or verify a domain), then start a new session. Claude then creates the domain, prints the DNS records for you to add (Resend records only; the Google Workspace MX/SPF/DKIM records stay as they are), verifies, and sends a test to an address you name.
4. **Judge.me CSV, payouts, billing PDFs** from Shopify admin (one checklist in `docs/SHOPIFY_EXIT.md`, about 20 minutes). Then you decide about cancelling.
5. **Decide:** opening stock per variant after a physical count (enter in `/admin/inventory`; do not switch purchasing on before), shipping figures (Shopify: 4.99, free over 50, express 6.99; site: 3.95, free over 60), and a second Supabase project for production (free tier allows two; do it before the first real order).
6. **Vercel clean-up:** there are older general Preview copies of the three secrets alongside the branch-scoped ones; the connector cannot delete variables, so remove the duplicates in Vercel, Settings, Environment Variables.

Do not add production keys, change DNS, switch purchasing on or cancel Shopify until the items above are ticked.
