# Founder launch checklist, in the order to do it (updated 13 Dec 2026)

Nothing below has been done for you unless it says so. **Do not paste any key or password into chat.** Keys go only into Vercel (Project, Settings, Environment Variables) or the provider's own page. Items marked **APPROVAL** are ones I will not do without your explicit yes.

**Latest verified website (preview, Stripe test mode, behind your Vercel login):** https://yaqeen-collective-git-claude-youthful-edison-vkgmg0-yaqeen13.vercel.app
**Stock dashboard:** https://yaqeen-collective-git-claude-youthful-edison-vkgmg0-yaqeen13.vercel.app/admin/inventory (sign in with your admin email; the first tab is "Count stock"). Product readiness: `/admin/readiness`. Orders: `/admin/orders`. Shipping and settings: `/admin/settings`.

## The essential path (the short version; detail below)
1. Count stock on your phone (A1). 2. Confirm prices, shipping figures and the legal details (A3 to A6, L). 3. Activate your Stripe account, keep it in test mode (C). 4. Approve Vercel Pro, then I add the Production settings (D, E). 5. Test the full journey on your own phone (F). 6. One backup and one restore test (G). 7. Approve the merge to `main`, the domain and the DNS change (H). 8. Approve live Stripe, then place one real order yourself (I). 9. Keep Shopify until that order is confirmed (K).
Migrations 022 and 023 are **not** on this path: nothing on the shop, bag, checkout, payments, stock, orders, emails or dispatch uses them (proved, see `docs/LAUNCH_AUDIT.md`). The portable prayer mat is private and does not need a count or a photo for launch.

## A. Today, no money, no approvals (about an hour)
1. **Count your stock.** Open the stock dashboard on your phone. For each product and size, type how many you physically have. Leave anything you have not counted empty. Press Save. Rules: a variant becomes buyable the moment it has a count above zero; an uncounted or zero variant stays unavailable; nothing from old Shopify figures is used. Count bestsellers first (suggested order: Al-Mukallah and Ar-Rawdah shemaghs, White and Black thobes, kufis, An-Nur and Al-Layl). The portable prayer mat is private (see below): you can still count it in the dashboard so the number is ready when you decide what to do with it, but it is not needed for launch.
2. **Choose the products that go live.** Only counted variants will sell, so this is automatic. Products to keep hidden (they already are): **Portable Pocket Prayer Mat** (private: stock and records kept, not sold on the site; to publish it later, remove `portable-pocket-prayer-mat` from `launch.privateProducts` in `data/site.json`, it is a one-line change I make when you ask), Heavyweight Moroccan Djellaba, Premium Hardcover Quran, Turkish Prayer Mat, all gift boxes, winter, Ramadan. I have not created any rule that gives mats away: complimentary gifts, TikTok Shop sales and private prospecting gifts need your approval before any rule exists.
3. **Confirm prices.** Current prices: shemaghs £20.99 to £24.99, thobes £29.99, kufis £14.99, the pocket prayer mat (private) £4.99. Tell me any to change.
4. **Confirm the shipping figures** and approve them in `/admin/settings`: £3.95 standard, free UK delivery from £50, dispatch 1 to 3 working days. Do not approve a delivery-time promise you cannot keep.
5. **Send me, in one message, the legal details I cannot invent** (full list in section L).
6. **Read and approve or correct the policy text** (`docs/POLICIES_FOR_APPROVAL.md`). Three returns lines currently conflict with UK consumer law and need your decision (`docs/LAUNCH_SETTINGS.md`).

## B. Photography (does not block launch of counted products)
- **16 Dec:** the six shemaghs are renamed (`docs/SHEMAGH_RENAMING.md`). Their hero photographs still show the OLD names baked into the image, so replace them with the new photography in `/admin/media` (Replace keeps position and role; up to 25 MB; see `docs/MEDIA.md`). Do one test upload on the preview first.
Priorities, in order: Al-Mukallah (Royal Black) and Ar-Rawdah (Pristine White) shemaghs; White and Black thobes; kufis; An-Nur and Al-Layl; (the pocket prayer mat is private, so it comes last). Standard, shot list and the original-versus-enhanced approval workflow: `docs/PHOTO_AUDIT.md` and `docs/PHOTOGRAPHY_BRIEF.md`. Upload through `/admin/media`; I will not replace live images without your approval.

## C. Stripe (activate the account; live payments are still APPROVAL)
1. In the Stripe dashboard finish **account activation** (business details, bank account, identity). I cannot do this for you.
2. In Stripe, Settings, Payment methods: switch **off** Klarna, Amazon Pay, Bacs and SEPA. Keep cards, Apple Pay, Google Pay, Link, Revolut Pay.
3. Leave **Stripe Tax off** (not VAT-registered).
4. Do **not** copy live keys anywhere yet.

## D. Spend that needs your approval
| Item | Cost | Needed because |
|---|---|---|
| Vercel Pro | about $20 a month (about £15 to £16; confirm on Vercel's pricing page) | Hobby is non-commercial |
| Supabase Pro | $25 a month, optional but recommended | daily backups, no pausing |
Everything else (Resend free tier, Supabase free tier, Stripe per-transaction fees of about 1.5% + 20p on UK cards) has no monthly fee. Minimum compliant running cost about $20 a month against about £25 for Shopify. **APPROVAL needed for each purchase.**

## E. Production configuration (after Vercel Pro)
In Vercel, Project, Settings, Environment Variables, **Production** (these do not exist yet):
`COMMERCE_PROVIDER=supabase`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (sensitive), `NEXT_PUBLIC_SITE_URL=https://yaqeencollective.com`, `RATE_LIMIT_SALT` (long random), `RESEND_API_KEY` (a new sending-only key for this domain), `EMAIL_FROM=Yaqeen Collective <support@yaqeencollective.com>`, `ADMIN_ALERT_EMAIL=support@yaqeencollective.com`. Stripe keys stay **test** until section I. Recheck with `npm run env:check`. Database choice: the current project (0 orders, real catalogue) can serve as production, or you can create a separate one; I recommend keeping this one and enabling Supabase Pro.

## F. Test everything again on the preview, on real devices (you)
With Stripe in test mode and your own email: browse, pick a size, add to bag, see shipping, pay with card `4242 4242 4242 4242`, check the order in `/admin/orders`, the stock drop, the customer email and the founder alert, mark it dispatched with a tracking number, then refund it. Do it on an iPhone (Safari, Apple Pay) and an Android phone (Chrome, Google Pay). Tell me what you see. Until this passes I will not call checkout commercially verified.

## G. Backups and the repository
1. Take one encrypted backup and do **one restore test** into a throwaway free project (`docs/BACKUP.md`). Keep two copies of your originals (photos, footage) on your own drives. Never put backups in GitHub.
2. Make the repository private if you want it private (`docs/REPO_PRIVATE.md`, five steps, **your decision**). I found no credential in the full history.

## G2. Railway trial (approved 19 Dec, Option A, conditional on commercial use)
1. Send the drafted support email in `docs/RAILWAY_TRIAL.md` and keep the written answer. If Railway says no or is vague, the fallback is Railway Pro (about £19) or Vercel Pro; do not go live on Hobby without a yes.
2. Create the Railway account (30-day Trial, no card), deploy the branch with the settings in `docs/RAILWAY_TRIAL.md`, then give me the URL; I run `node scripts/check-deployment.mjs <url>` and the test-mode Stripe, email, upload and sign-in checks.
3. In Railway set a usage limit near $8 and an alert; add a free uptime monitor on `/api/health`; turn on Stripe failure notifications.
4. For backups: give me the session-pooler database URL and a passphrase (through the secure form, never chat) so I run one live backup and restore check; optionally create a free Cloudflare R2 bucket for off-site copies.
5. No purchase, DNS change or live payment happens without your approval.

## H. Approve the go-live steps (each is an APPROVAL)
1. Merge the working branch into `main` so Production builds the site.
2. In Vercel, Settings, Domains: add `yaqeencollective.com` and `www.yaqeencollective.com`; note the records Vercel shows.
3. At GoDaddy, lower TTL to 300 seconds a day ahead, screenshot every DNS record, then replace **only** the root A record and the `www` CNAME. **Do not touch MX, the Google SPF/DKIM TXT records, or the Resend `send`, `resend._domainkey` and `rsend` records.** Add redirects: `www` to root or the reverse as Vercel suggests (`docs/DOMAIN_CUTOVER.md`).
4. In Supabase, Authentication, URL Configuration: Site URL `https://yaqeencollective.com`, redirect `https://yaqeencollective.com/**`.

## I. Go live on payments (APPROVAL)
1. Stripe, switch to live, create **live** keys; put them into Vercel Production (`STRIPE_SECRET_KEY`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` if used).
2. Stripe, Developers, Webhooks, add endpoint `https://yaqeencollective.com/api/stripe/webhook` with events `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`, `charge.refunded`; copy its signing secret into Vercel Production as `STRIPE_WEBHOOK_SECRET`; redeploy.
3. Place **one real order yourself** for the cheapest item, check order, stock, both emails, then refund it in Stripe and in `/admin/orders`.

## J. Final launch verification (I run what I can; you confirm on a phone)
Home, shop, one product per type, size picker, bag, shipping line, checkout, success page, `/robots.txt` indexable, `/sitemap.xml` has live products only, an old Shopify URL redirects, a test email to support arrives (MX untouched), `/winter`, `/gifts`, `/ramadan` all return not found, the djellaba page returns not found.

## K. Rollback
Put the two old DNS values back (A record and `www`); with TTL 300 it takes about five minutes and Shopify answers again. Shopify stays untouched until your first successful live order and your own sign-off (`docs/SHOPIFY_CANCELLATION.md`). Do **not** cancel Shopify before then. If Stripe misbehaves: switch purchasing off per product in the dashboard, or ask me to set `launch.mode` to `"enquiries"`.

## L. Information I need from you for the legal pages (I will not invent any of it)
Legal trading name and structure (sole trader or limited company); company number and registered office if a company; a geographic address where you can be contacted (UK e-commerce rules require it on the site); confirmation you are **not** VAT-registered; whether you have paid or are exempt from the **ICO data protection fee**; who pays return postage and how fast you refund (UK law: refund within 14 days of getting the goods back, including standard delivery); whether you will refund before the goods arrive; dispatch and delivery wording you can truly keep; courier name; your support hours. Also confirm the privacy page may name Supabase, Vercel, Stripe and Resend as processors. This is general guidance, not legal advice: a solicitor review is optional but sensible.

## M. If Shopify expires first
A temporary **order by enquiry** mode is built and **off**. When you approve it I set `launch.mode` to `"enquiries"` and deploy; every shop page then sends visitors to `/enquiries` (email and contact form for support@yaqeencollective.com, no payment, no stock or delivery claims) and `/api/checkout` refuses. It only helps once the domain points at Vercel (section H), which needs your approval.

## Deferred, kept intact
Acquisition migrations 022 and 023 (left unapplied by your decision on 13 Dec; the environment had also declined 022; storefront has no dependency; they are resolved in Phase 3 of `docs/MASTER_ROADMAP.md` by an authorised route), AI agents (paused, £0 spent), Part 2B/3A/3B, personalised gifting pages, social automation, Higgsfield, Google Reviews.
