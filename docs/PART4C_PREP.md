# Part 4C preparation: production launch and Shopify exit (6 Dec 2026)

Nothing in this file has been done. It is the consolidated list of what stands between the verified preview and a live store. Verification levels are in `PROGRESS.md`; the launch checklist is `docs/LAUNCH.md`; DNS is `docs/DOMAIN_CUTOVER.md`; the founder's steps are `docs/FOUNDER_SETUP.md`.

## 1. Preview and production separation (recommendation)

Cheapest safe shape, in this order:

| Layer | Now | Before the first real order |
|---|---|---|
| Hosting | One Vercel project; branch `claude/youthful-edison-vkgmg0` is the protected preview | Same project. Production = `main`, a separate set of Production environment variables. Preview keeps Preview-only variables |
| Database | One Supabase project (London). Holds only the catalogue, settings and the Shopify archive; test data removed | A **second free Supabase project** for Production, so preview experiments can never touch customers, orders or stock. Run migrations 001 to 013, seed the catalogue, add the founder to `admins` |
| Stripe | Sandbox account, test keys, webhook to the preview | Live keys exist only in Vercel Production. A separate live webhook endpoint to `https://<domain>/api/stripe/webhook`. Preview keeps test keys |
| Email | Outbox only (nothing is sent) | Resend with the verified sending domain; separate API key per environment |
| Admin | Preview `/admin`, protected | Production `/admin`; the production `admins` table is separate |
| Storage | `private-exports`, `media-originals` private | Recreate both private buckets on the Production project; upload the archive there too |

Cost: Supabase free tier supports two projects; Vercel Hobby or Pro is already in place; Resend free tier (100 emails a day) is enough at launch. No subscription needs to be bought to complete Part 4C. Approval is needed before any paid plan.

Housekeeping noted: the Vercel project holds some Preview secrets both as general and as branch-scoped entries. The connector has no delete tool, so the founder removes the duplicate general-Preview copies in Vercel, Settings, Environment Variables.

## 2. Production credentials (names only, no values)

Vercel Production: `COMMERCE_PROVIDER=supabase`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`, `STRIPE_SECRET_KEY` (live), `STRIPE_WEBHOOK_SECRET` (live endpoint), `NEXT_PUBLIC_SITE_URL`, `RESEND_API_KEY`, `EMAIL_FROM`, `STRIPE_CHECKOUT_LOGO_URL`. `STRIPE_AUTOMATIC_TAX` stays **unset**. Secrets are entered by the founder or through the request-credential form, never in chat or Git.

## 3. Open commercial decisions (founder)

1. **Stock**: enter real quantities from a physical count in `/admin`. Shopify's quantities are in the archive for reference only; nothing was loaded.
2. **Shipping**: Shopify charges 4.99 (free from 50; its policy text says 40), express 6.99, EU 16.99, rest of world 23.99. The site is provisional UK only, 3.95, free over 60, no express, no delivery estimate. Confirm real courier cost, then approve in `/admin/settings`. Until `approved` is true the numbers are not presented as final.
3. **Returns wording**: the Shopify policy says 14 days from receipt, buyer pays return shipping unless faulty. Confirm it is what you want to promise (UK Consumer Contracts Regulations give a 14-day cancellation right from delivery for online sales).
4. **Reviews**: export the Judge.me CSV (32 genuine reviews) and import it. No rating shows until then.
5. **The 10% welcome incentive** stays off until you approve it.
6. **VAT**: not registered; nothing to configure. The VAT monitor (`/admin/vat`) warns as sales approach the threshold. Do not write VAT wording.
7. **Gift boxes, Winter, Ramadan and future products** stay non-purchasable until you switch each on.

## 4. Launch requirements (Part 4C order of work)

1. Production Supabase project created, migrations applied, founder admin sign-in proven on a real device.
2. Resend domain verified (DNS approval), order confirmation and contact flows delivered to an authorised address.
3. Stripe live account activation by the founder; live webhook endpoint; one real low-value order by the founder, refunded afterwards.
4. Stock entered, shipping approved, policies reviewed (privacy page names Supabase, Stripe, Resend).
5. Health check (`npm run health -- --url <production>`), mobile and desktop pass, Lighthouse spot check.
6. DNS cutover per `docs/DOMAIN_CUTOVER.md`, keeping Google Workspace mail records intact.
7. Shopify: confirm the manual exports (payouts, finance, billing PDFs, Judge.me CSV), a second backup copy, then cancel Shopify **only with the founder's written go-ahead**.

## 5. Founder actions blocking Part 4C

| # | Action | Why only the founder can do it |
|---|---|---|
| 1 | Supabase, Authentication, URL Configuration: set Site URL to the preview URL (later the domain) and add `<url>/**` to redirect URLs | No connected tool can edit Auth URLs |
| 2 | Make `support@yaqeencollective.com` able to receive the magic link: add it as a Supabase team member, or configure Resend SMTP | Supabase's built-in mailer only sends to team members |
| 3 | Reconnect the Resend connector with full access (Claude settings, Connectors, Resend), then start a new session | The connector reports "requires additional permissions" |
| 4 | Take a second copy of `private-exports/shopify/2026-12-06/` into encrypted storage you control | Supabase alone is not an independent backup |
| 5 | Run the manual exports (see `docs/SHOPIFY_ARCHIVE_MANIFEST.md` items 12 to 17, 20) | The connector cannot read them |
| 6 | Decide the commercial items in section 3 | Owner decisions |
