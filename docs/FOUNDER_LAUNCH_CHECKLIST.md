# Founder launch checklist, in the order to do it (rewritten 19 Dec 2026, second pass)

## THE ORDERED LIST OF WHAT YOU MUST DO PERSONALLY
Decision made 19 Dec: **Vercel Pro is the launch host. Railway is no longer a launch requirement** (kept as a future cost option, `docs/RAILWAY_TRIAL.md`). Vercel's Terms (section 4) allow Hobby only for personal or non-commercial use.

**What Vercel Pro really costs (from Vercel's pricing page and terms, read 19 Dec 2026):** $20 a month for one seat. Prices **exclude VAT**; Vercel adds tax from your billing address, so a UK card or address will show about **$24 a month with 20% VAT, about £18 to £20** (the repo's conservative rate is $1 = £0.85, so £20.40 at worst). Not being VAT-registered, you cannot reclaim it. It includes a **$20 monthly usage credit** and one developer seat; extra seats are $20 each (you need none). Usage beyond the credit is billed on demand (for example $0.60 per million function calls); this site is far below that. **Choose plain "Pro", not the "Holiday Bundle"** (it renews at $25 a month) **and not the "free trial"** (under Vercel's terms, trial-plan content may be used to train AI). The exact total including VAT is shown at checkout before you pay: if it is above $25 a month, stop and tell me.
**All-in monthly:** Vercel about £18 to £20, Anthropic capped at £8 (real use so far about 1p), Supabase Free £0, Resend Free £0, Stripe about 1.5% + 20p per UK card sale. **About £19 to £28 worst case, nearer £20 in practice: inside your £25 to £30.**

| # | What you do | Link | Time | Required? | Cost |
|---|---|---|---|---|---|
| 1 | **Buy Vercel Pro** (plain Pro, one seat). Vercel dashboard, team Yaqeen, Settings, Billing, upgrade. Check the total with VAT at checkout | https://vercel.com/pricing | 5 min | **Mandatory** | about £18 to £20 a month |
| 2 | **Set Vercel spend protection** straight after: Settings, Billing, Spend Management, Add Budget, **Team**, **$30**, tick **Pause production deployments**, keep email and SMS alerts on. (Vercel documents that new Pro teams default to a $200 budget; $30 is a sensible ceiling for this site because the $20 credit covers normal use. The check runs every few minutes, so it is a safety net, not a to-the-penny cap.) | https://vercel.com/docs/spend-management | 5 min | **Mandatory** | £0 |
| 3 | **Activate your live Stripe account**: business details, bank account, identity. The only Stripe account I can see is a sandbox with charges disabled; I cannot activate a live one for you. Slowest step (1 to 3 working days of Stripe checks), so do it first | https://dashboard.stripe.com/account/onboarding | 20 min | **Mandatory** | £0 |
| 4 | In Stripe turn **off** Klarna, Amazon Pay, Bacs and SEPA; keep cards, Apple Pay, Google Pay, Link; leave Stripe Tax **off**; turn on email alerts for failed webhooks | https://dashboard.stripe.com/settings/payment_methods | 10 min | **Mandatory** | £0 |
| 5 | **Count your stock** on your phone (a size sells only once it has a count above 0). Start with Al Bahr, Al Safa, Al Sitr, Al Zaytun, Al Fiddah, Al Raml, kufis, thobes | https://yaqeen-collective-git-claude-youthful-edison-vkgmg0-yaqeen13.vercel.app/admin/inventory | 30 to 60 min | **Mandatory** | £0 |
| 6 | **Send me the legal details** in one message (use `docs/FOUNDER_QUESTIONNAIRE.md`, one reply covers everything) (trading name and structure, contact address, ICO fee status, returns choices; section L below) | chat | 15 min | **Mandatory** | £0 |
| 7 | **Approve or correct the policy text**, especially the three returns lines that conflict with UK consumer law | `docs/POLICIES_FOR_APPROVAL.md` | 20 min | **Mandatory** | £0 |
| 8 | **Confirm prices and shipping** (shemaghs £20.99 to £24.99, thobes £29.99, kufis £14.99; £3.95 standard, free from £50) and press Approve | `/admin/settings` on the preview | 10 min | **Mandatory** | £0 |
| 9 | **Paste the secret keys into Vercel Production** (I add the public ones): `SUPABASE_SERVICE_ROLE_KEY`, Stripe **live** keys (after step 3 and my go-ahead only), `RESEND_API_KEY`, `RATE_LIMIT_SALT`, `CRON_SECRET`, `ANTHROPIC_API_KEY` is already set. Mark each Sensitive | https://vercel.com/yaqeen13/yaqeen-collective/settings/environment-variables | 15 min | **Mandatory** | £0 |
| 10 | **Take one backup and one restore test** (`docs/BACKUP.md`; give me the pooled database URL only through the secure card). Weekly after that until I automate it | `docs/BACKUP.md` | 15 min | **Mandatory before real money** | £0 |
| 11 | **Test the whole journey on your phone** on the preview in test mode: card 4242 4242 4242 4242; check the order, the stock drop, both emails | the preview URL above | 20 min | **Mandatory** | £0 |
| 12 | **Approve go-live**, each separately: merge to `main`; add `yaqeencollective.com` and `www` in Vercel (Settings, Domains); change only the two GoDaddy records (never MX or the Google and Resend records); switch Stripe to live keys and the live webhook; place **one real order** and refund it | sections H and I below | 45 min | **Mandatory; my steps wait for your yes** | £0 |
| 13 | Run the content steps when convenient: press **Develop production pack** on an approved concept and tell me; press Test connection on the other AI agents | `/admin/agents` | 5 min | Recommended | about 1p each |
| 14 | Google OAuth for support@ (draft-only Gmail). Your DNS notes mention Google SPF and DKIM, so it is probably Workspace (Internal OAuth, no verification): confirm at https://admin.google.com | `docs/EMAIL_SETUP.md`, guide C | 30 min | Optional for launch | £0 |
| 15 | Replace product photographs as you get them (does not block launch): `/admin/media`, open the product, Replace keeps position, role, variants, SEO and reviews | `/admin/media` on the preview | 5 min per product | Optional | £0 |
| 16 | Set the Anthropic monthly limit to $5 (a second fence behind our caps) | https://console.anthropic.com/settings/limits | 2 min | Recommended | £0 |
| 17 | Free uptime monitor on `/api/health` once the domain is live (for example UptimeRobot free) | https://uptimerobot.com | 5 min | Recommended | £0 |
| 18 | Repository private (your decision) | `docs/REPO_PRIVATE.md` | 10 min | Optional | £0 |

**What I do without you, now and as each step lands:** add the public Production variables the moment Pro is active; write and publish the policy pages once you send step 6 and approve step 7; run `scripts/check-deployment.mjs` and the Playwright mobile and desktop checks on Production before the DNS change; confirm Stripe webhook events arrive; keep Supabase healthy (checked today: project healthy, no security warnings except the leaked-password setting, performance notes are low-impact at our size; the daily cron on Production keeps the free database from pausing); keep the Content, B2B and supplier agents drafting for approval; and continue Gmail, supplier, affiliate, gifting, Instagram, TikTok and Higgsfield work in the roadmap.
**Fastest realistic timeline:** steps 1 to 8 today; Stripe's checks are the long pole (1 to 3 working days); steps 9 to 12 in one sitting the day Stripe confirms charges are enabled.
**Reliability on free tiers (honest):** Supabase Free has no automatic backups and pauses after about a week without activity, so we rely on (a) the daily Production cron touching the database, (b) your weekly backup until automated, (c) one verified restore before real money. If the shop grows, Supabase Pro ($25) is the first upgrade.
**Known cleanup:** the test-mode Stripe webhook URL contains a Vercel protection-bypass token. It is preview and test only; delete that endpoint in Stripe when you go live.

---
(The detailed sections below are unchanged and still apply.)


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

## International delivery (added 20 Dec 2026; not needed for the UK launch)
Rates and zones are already loaded (see `docs/INTERNATIONAL_SHIPPING.md`). Your part: weigh the outer packaging and each product, then give the final approval in `/admin/settings` (Approve all Ready destinations, switch on, Save). The US and non-EU countries stay off until their customs rules are checked.

## Update 20 Dec 2026
The single, current founder list is `docs/FOUNDER_TODO.md`. Live Stripe: account accessed by the founder; live keys, live webhook secret and one real verified order remain outstanding. Stock counts and product weights are postponed until the physical products are available.
