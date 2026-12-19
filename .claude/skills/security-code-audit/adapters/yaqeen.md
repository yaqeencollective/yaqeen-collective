# Yaqeen adapter for security-code-audit

Stack: Next.js 16 (App Router), TypeScript, Supabase (Auth, Postgres with row-level security, Storage), Stripe Checkout, Resend email, Vercel hosting. The repository is PUBLIC, so git history matters and nothing secret may be committed. Source of this list: 05-security-adoption-plan.md Part 6. It is unverified against live behaviour: the repo's tests (`tests/pg`, `tests/e2e`) are the evidence source for runtime claims. The upstream method had no Next.js, Supabase or Stripe section.

## Map targets
Routes under `src/app/api/**` and `src/app/admin/**`; server actions; middleware; `src/lib/supabase/*`; migrations in `supabase/migrations`; env use; `next.config.ts` headers and redirects; `vercel.json`; dependencies.
Units to review one at a time: checkout; the Stripe webhook and `commit_checkout`; admin routes and `withAdmin`; public forms and rate limit; uploads and storage; RLS policies; agents and approvals; cron.
Assets: orders, stock, customers, subscribers, keys, audit log. Principals: anonymous visitor, customer, creator, admin, third-party site, supplier, agent output.

## Auth and admin
- Every `/api/admin/*` route is wrapped in `withAdmin` and writes `audit_log`. Find any route that is not.
- Admin allow-list goes through `private.is_admin()`; no policy calls the old public function (it was moved to the `private` schema on 9 Dec 2026; older migrations need `set search_path to public, private;`).
- The service-role key is used server-side only and never imported into client components; no secret under `NEXT_PUBLIC_*`.
- Sign-in is magic-link only: `shouldCreateUser: false`; redirect URL allow-list; no open redirect in `next` or `returnTo`.
- Public-path allow-listing matches exact paths, not prefixes; check trailing slash, case and encoded paths.

## RLS and data
- Every `public` table has RLS enabled; each policy uses `(select auth.uid())` correctly, has `with check` on writes, and does not trust user-editable `user_metadata`.
- Views and functions: `security_invoker`, `search_path` set; `SECURITY DEFINER` functions justified and not callable by `anon` unless intended. Do not revoke `is_admin` from `anon` blindly (129 dependencies noted in project docs).
- Compare policy rules against queries that run through the service role (policy versus query disagreement).
- Storage: bucket publicity, upload path ownership, signed-URL lifetime and scope, private `media-originals` bucket.
- Customer data in logs, error responses, agent context or analytics.

## Stripe and orders
- Webhook verifies the signature over the exact raw body; handler idempotent on event id and `stripe_session_id`; events claimed with `claim_webhook_event`; failure answers 500 so Stripe retries; unknown event types ignored safely; orders written only by the webhook; no purchase event from the browser.
- Checkout re-prices from the catalogue server-side; rejects unknown or sold-out variants; caps quantity; shipping and free-delivery threshold enforced server-side (config in `config.shipping`); gift-box and lifecycle gates enforced in the API with 409, not only in UI; promotion code single-use and atomic; the success page cannot mark an order paid.
- Payment-method allowlist fails closed (`CHECKOUT_PAYMENT_METHODS`); `cs_test_` orders cannot affect live finance numbers.
- Stock changes only through SQL functions (`reserve_stock`, `commit_checkout`, `release_reservation`, `adjust_inventory`, ...); no read-then-write in JS; concurrency covered by `bash scripts/pg-test.sh`.

## Input, injection, SSRF
- Every API body validated (zod or the parsers in `lib/admin-commerce.ts`); size limits; honeypots (`name="website"`); DB-backed rate limits fail open by design: confirm that cannot be abused on expensive endpoints (checkout, enquiry, subscribe, waitlist, gift claim) and that limiter keys cannot be spoofed with forwarded headers.
- No raw SQL string building; `rpc` args typed; user text in `.or()` or `.ilike()` escaped.
- Any server-side fetch of a user-supplied URL (media import, feeds, link preview): scheme and host allow-list, block private and metadata IPs, no redirects to internal hosts.
- Content from `content.json`, reviews, CMS or agents rendered without `dangerouslySetInnerHTML`; JSON-LD escaped (`<` in user text).
- Email templates escape user text; no CR or LF in subject, to or reply-to; contact forms cannot act as an open mail relay.
- Uploads: byte-sniffing, extension and content-type match, size caps (50 MB on the Free tier), no script-capable SVG from the site origin, sanitised file names.

## Secrets and config
- Secrets scan of tree and git history. Patterns: `sk_live_`, `sk_test_`, `whsec_`, `rk_`, `eyJ` JWTs, `service_role`, `re_`, `AKIA`, private key headers. `.env*` ignored except `.env.example`; backups (`*.sql.gz.enc`) and exports (`private-exports/`, `*.customers.csv`, `*.orders.csv`) ignored.
- Headers: CSP, `frame-ancestors` or X-Frame-Options, HSTS, nosniff, Referrer-Policy, Permissions-Policy; cookies Secure, HttpOnly, SameSite; CORS not `*` on credentialed routes; source maps not public; previews noindex and not exposing admin; error pages without stack traces.
- Cron endpoint `/api/cron/agents` closed without `CRON_SECRET`; constant-time compare; skipped on previews.
- No workflow may hold database credentials or upload backups (public repo).

## AI and agents
- Every model call goes through `generate()` (`src/lib/ai/generate.ts`); the spend guard reserves worst-case cost; keys server-only (`ANTHROPIC_API_KEY`); external content wrapped with `lib/ai/untrusted.ts`.
- No agent tool sends, posts, pays, refunds or edits live data; approvals carry a SHA-256 of the exact action, re-hashed on edit, enforced by a DB trigger; agent output validated against the catalogue before storage; text in reviews, enquiries or waitlist entries cannot trigger actions.

## Dependencies and third-party scripts
Lockfile committed and `npm ci` used; `npm audit --omit=dev` is a network step needing approval; new packages with install scripts reviewed; GitHub Actions pinned by SHA. Analytics and session replay load only after consent (`NEXT_PUBLIC_ANALYTICS=on` plus visitor consent); no tag manager that can inject arbitrary script; Stripe and Supabase JS from official origins only.

## Project rules to respect while auditing
Read-only: no live Stripe, Supabase or Resend calls; no purchases; never print keys. Use `get_advisors` (security and performance) after schema changes and report, do not auto-fix. Migrations from 015 on are additive only. Existing review notes: `docs/SECURITY_REVIEW.md`. Do not claim anything works beyond what a test exercised; state the verification level (unit, real local Postgres, local browser with fixtures, deployed preview, live).
