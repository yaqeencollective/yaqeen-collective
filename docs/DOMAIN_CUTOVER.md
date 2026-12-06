# Domain migration readiness

**Nothing in this document has been done.** No DNS record has been read or changed from here, the domain has not been transferred, and the new site is not on `yaqeencollective.com`. Every step below needs the owner, and the cut-over itself needs the owner's explicit go-ahead.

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
