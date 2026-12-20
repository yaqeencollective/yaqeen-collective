# Domain migration readiness

## Exact records and current state (19 Dec 2026)
Prepared 19 Dec 2026. Status: **domains attached to the Vercel project (done); DNS NOT changed; no live traffic moved.** Nothing here transfers or cancels the domain (renews 15 Feb 2027 at GoDaddy).

### What is already done (verified through the Vercel API)
- `yaqeencollective.com` (primary) and `www.yaqeencollective.com` (308 redirect to the apex) are attached to the `yaqeen-collective` project, team `yaqeen13`.
- Production environment variables added (public values only): Supabase URL and anon key, `NEXT_PUBLIC_SITE_URL=https://yaqeencollective.com`, `EMAIL_FROM`, `ADMIN_ALERT_EMAIL`; `COMMERCE_PROVIDER=supabase`.
- Today the apex still points at Shopify (`23.227.38.32`) and `www` has no record, so visitors still see the Shopify shop.

### The only two records to change in GoDaddy (at the moment of cutover, after approval)
GoDaddy > My Products > yaqeencollective.com > DNS (Manage DNS).

| Type | Name | Change to | TTL |
|---|---|---|---|
| A | `@` | **76.76.21.21** (replace the existing value `23.227.38.32`) | 600 seconds (the GoDaddy minimum; set it a day early) |
| CNAME | `www` | **cname.vercel-dns.com** (add; if a `www` record exists, edit it) | 1 hour or default |

Vercel also reports the newer pair `216.150.1.1` and `216.150.16.1` as its first choice. Either works; use only the one above to keep it simple. Do not add AAAA records.

### Records that must NOT be touched
Do not edit or delete any of these. They carry email and none collides with the two rows above:
- **MX** records at `@` (Google Workspace mail for support@).
- **TXT** at `@` (SPF `v=spf1 ...` and any Google site verification).
- **TXT** `_dmarc` (DMARC) and the Google DKIM record `google._domainkey`.
- Resend (verified today; sending enabled): **TXT** `resend._domainkey` (DKIM), **MX** `send` (feedback-smtp.eu-west-1.amazonses.com, priority 10), **TXT** `send` (`v=spf1 include:amazonses.com ~all`), **CNAME** `rsend` (send.forge.rmta.net).
- Any Shopify-only records (a `shops.myshopify.com` CNAME, or a `_dmarc` from Shopify) are harmless; leave them until Shopify is cancelled.

### Order of events at cutover (each needs the founder's go-ahead)
1. Production deployment exists and passes `scripts/check-deployment.mjs` and the phone/desktop checks on its `*.vercel.app` URL (Claude does this after the merge you approve).
2. You lower the A record TTL to 600 a day before.
3. You change the two records above. Vercel issues the TLS certificate automatically (usually within minutes).
4. Claude verifies: apex 200, `www` 308 to apex, robots/sitemap, an email to support@ still arrives, Resend still verified.
5. Rollback (about 5 to 10 minutes): put `23.227.38.32` back on the A record and remove the `www` CNAME. Shopify answers again. Do not cancel Shopify until your first successful live order.

### Stripe links that must follow the domain
After the domain is live, Stripe Checkout return URLs come from `NEXT_PUBLIC_SITE_URL` (already the apex). The live webhook endpoint is `https://yaqeencollective.com/api/stripe/webhook` (confirm the exact path in `docs/STRIPE.md`). Delete the old test-mode endpoint whose URL contains a Vercel bypass token at go-live.

### Cutover, step by step (reconfirmed against Vercel on 20 Dec 2026; DNS still unchanged)
Vercel still reports the domain as not yet configured and still lists the same values (A 76.76.21.21 or the newer pair 216.150.1.1 and 216.150.16.1; CNAME cname.vercel-dns.com or the project value 876a26013bd0d8f0.vercel-dns-017.com). The nameservers are GoDaddy's (ns13/ns14.domaincontrol.com), so records are edited in GoDaddy, not Vercel.
1. **Write down the old values first** (this is the rollback): the A record `@` (23.227.38.32) and its TTL, and any `www` record (there was none in public DNS).
2. GoDaddy > My Products > yaqeencollective.com > DNS > **A** `@`: pencil icon, Value `76.76.21.21`, TTL `600 seconds`, Save.
3. **CNAME** `www`: Add New Record, Type CNAME, Name `www`, Value `cname.vercel-dns.com`, TTL 1 hour, Save. If a `www` CNAME to Shopify already exists, edit it instead of adding a second.
4. Touch nothing else (MX, TXT, `_dmarc`, `google._domainkey`, `resend._domainkey`, `send`, `rsend`).
5. Tell Claude "DNS changed". Claude then checks Vercel's domain status, the certificate, `scripts/check-deployment.mjs https://yaqeencollective.com --production`, the indexable header, www redirect, the hydration error on the real domain, mail records and Resend.
6. **Rollback** (any time, up to about one hour to propagate at the old TTL, 10 minutes at 600): set the A record `@` back to `23.227.38.32` and delete the `www` CNAME. Shopify serves again. Nothing in the database or Vercel needs undoing.
What visitors see after the switch: the full catalogue and all brand pages, every product marked "Currently unavailable" (no Add to bag), policy pages for shipping and returns, contact by email only (forms are closed), no Shopify shop. Orders cannot be placed until stock is counted, live Stripe is verified and the data switch is opened.

---

**Update 19 Dec 2026: see the exact records section first.** DNS has not been changed and the domain has not been transferred. Every step below needs the owner, and the cut-over itself needs the owner's explicit go-ahead.

## Principles

1. **Email must never go down.** Mail for `@yaqeencollective.com` is on Google Workspace. The cut-over changes where the *website* points. MX, Google SPF and Google DKIM records are not touched.
2. **Every step reversible.** Before changing anything, copy every DNS record (screenshot and text) into your password manager or an offline note. Rolling back = putting the old values back.
3. **Lower the TTL first.** 24-48 hours before cut-over, set the TTL of the records you will change (the root `A` and `www`) to 300 seconds, so a rollback takes minutes, not hours.
4. **Do not transfer the registrar** as part of this. Only the DNS records for the website change. Transfers are separate, optional and should wait.
5. **Go live in a quiet period** (not during a launch campaign, not at Ramadan peak).

## Before cut-over (all on a preview/staging URL)

- [ ] `docs/FOUNDER_SETUP.md` steps 1-18 done: Supabase, Stripe **test** mode run, email verified, policies published.
- [ ] Preview opened on a real iPhone and a real Android phone (`docs/DEVICE_CHECKLIST.md`).
- [ ] `npm run health -- --url <preview>` has no errors.
- [ ] Redirect map verified on the preview host: old Shopify paths (`/products/...`, `/collections/...`, `/pages/abous-us`, `/cart`) return 308 to the right place. They are listed in `data/redirects.json` and tested in `tests/seo.test.ts`.
- [ ] `NEXT_PUBLIC_SITE_URL` set to `https://yaqeencollective.com` in Vercel **Production** (canonical URLs, sitemap, emails use it).
- [ ] Stripe webhook for the **production** URL created (separate secret from the preview's).
- [ ] The Shopify store is **still live and untouched** (it keeps taking orders until the moment of cut-over if you wish).

## Cut-over steps (owner, at the registrar's DNS page)

1. In Vercel: Project → Settings → Domains → add `yaqeencollective.com` and `www.yaqeencollective.com`. Vercel shows the exact records it needs. Use those values; they can differ by account.
2. Record the **current** values of the root `A`/`ALIAS` and `www` `CNAME` (currently pointing at Shopify).
3. Replace only those two records with Vercel's. Leave **every other record**: MX, TXT (SPF, DKIM, DMARC, site verification), any CNAMEs for mail.
4. Wait for Vercel to show "Valid Configuration" and issue the certificate (minutes, up to an hour).
5. Check immediately (from a phone on mobile data and a laptop): home, a product, `/cart`, `/pages/shipping`, an old Shopify URL (should redirect), `https://yaqeencollective.com/robots.txt` (indexable), `/sitemap.xml`.
6. Send a test email to your support address from an outside account and confirm it arrives (proves MX was not disturbed).
7. Run `npm run health -- --url https://yaqeencollective.com`.

## Rollback (if anything is wrong)

Put the old `A`/`CNAME` values back. With TTL 300 it takes about five minutes to propagate. The Shopify store is still there, so customers see the old site. No data is lost because nothing was deleted.

## After cut-over

- Google Search Console: verify the domain (a DNS TXT record you **add**), submit `https://yaqeencollective.com/sitemap.xml`, check Coverage over the next two weeks.
- Keep Shopify running (or paused) for at least a few weeks so you can compare data and handle any late order query.
- Add the DMARC record described in `docs/FOUNDER_SETUP.md` if not already present.
- Only after a stable period and with Gate A in `docs/SHOPIFY_EXIT.md` signed, cancel Shopify.

## Things that can bite

| Risk | Mitigation |
|---|---|
| Two SPF records at the root (email suddenly fails) | One SPF record per hostname. Merge `include:`s, do not add a second |
| Deleting the Google MX/TXT records "to tidy up" | Do not. Only the web records change |
| Old Shopify URLs 404 after cut-over | Redirect map is tested; spot-check ten old URLs from Search Console or Analytics |
| Canonical/sitemap still on the preview host | `NEXT_PUBLIC_SITE_URL` Production value; the health probe flags noindex on production |
| Stripe webhook points at the preview | Create a second endpoint for the production URL; keep test and live separate |
| Shopify "domain connected" setting fights Vercel | Remove the domain from Shopify's Domains page **after** the site works on Vercel, not before |
| Customers mid-checkout on Shopify at the instant of cut-over | Cut over at a quiet hour; Shopify orders already paid are unaffected |
