# SEO, structured data and search readiness (Part 2, Step 17)

Status: **implemented and verified on a local production build.** Nothing here has been observed by a search engine yet: the production domain, Search Console and Merchant Center are owner actions (see "Owner setup").

## What is implemented

| Area | Implementation | Where |
|---|---|---|
| Titles and descriptions | One generated, unique title and description per product, collection and page; no em dashes; products use title, subtitle and type; collections use their products | `src/lib/seo.ts`, page `generateMetadata` |
| Canonicals | Every indexable route sets a canonical on `NEXT_PUBLIC_SITE_URL` (default `https://yaqeencollective.com`) | page metadata |
| Open Graph and Twitter | Product pages use the product photograph; other routes use the generated `opengraph-image.png` | `layout.tsx`, product page |
| Sitemap | Dynamic: home, shop, every active collection and product, content pages. Unvalidated routes (gifting, Ramadan) are not listed | `src/app/sitemap.ts` |
| Robots | Allows the site; disallows `/cart`, `/checkout/`, `/gift/`, `/api/`, `/search`; points at the sitemap. On any non-production deployment robots disallows everything | `src/app/robots.ts` |
| Preview safety | Previews send `X-Robots-Tag: noindex, nofollow` (from `next.config.ts`), robots disallow and `noindex` metadata. Production indexes only when `VERCEL_ENV=production` | `next.config.ts`, `isIndexable()` |
| Structured data | `Organization` and `WebSite` (site-wide), `Product` + `BreadcrumbList` (product pages), `CollectionPage`/`ItemList` + breadcrumb (collections) | `src/lib/seo.ts` |
| Server-rendered essentials | Titles, headings, prices, availability, descriptions, breadcrumbs and JSON-LD are in the initial HTML (no JS needed) | Server Components |
| Redirects | Shopify URL map, see below | `data/redirects.json`, `src/lib/redirects.ts` |
| Image alt text | Generated per photograph from product title, subtitle and view number; decorative hero frames use empty alt | `adapters/local.ts` |
| Merchant feed | `/feeds/google.xml` is generated and valid; **not submitted** | `src/app/feeds/google.xml/route.ts` |

### Structured data truthfulness rules (tested in `tests/seo.test.ts`)
- `offers` (price, availability) are emitted **only when checkout is live** (`STRIPE_SECRET_KEY` set). Until then Product data carries name, description, brand, image and SKU but no purchasable offer, because the store cannot yet sell.
- `aggregateRating` and `review` are emitted **only from genuine imported reviews** (`data/reviews.json`, Judge.me export). Today that file is empty, so none are emitted. Nothing is authored.
- No postal address, opening hours or telephone are published in `Organization`, because none have been supplied. `sameAs` lists only the real Instagram and TikTok URLs from `data/site.json`.
- All JSON-LD is serialised with `<` escaped.

### Headings, links, filters
- Exactly one `h1` per page, no skipped heading levels, every `<img>` has an `alt` (checked on the served HTML of each route in `tests/e2e/seo.cjs`).
- Product, collection and breadcrumb links are ordinary anchors (crawlable). The shop sort, in-stock toggle and category tabs are client state, not URLs, so there are no parameterised duplicates to canonicalise. `/search` is disallowed and `noindex`.
- There is no pagination: collections render fully (tested with 60 products without layout shift).

## Shopify to Next.js redirect map

Permanent (308) redirects, built at deploy time:
- Every product whose handle changed (`proposedHandle`) and every collection `legacyHandles`, generated from `data/catalogue.json`, one explicit rule each (no redirect chains).
- `/collections`, `/collections/all|vendors|types` to `/shop`; `/pages/about-us|abous-us` to the About page; `/pages/contact-us`, `/pages/faqs`; `/policies/refund-policy|shipping-policy|contact-information` to their equivalent pages; `/account*` and `/blogs/*` to `/`; `/cart/<anything>` to `/cart`.
- Tests assert: every destination exists, no source equals its destination, no destination is itself a source (no loops or chains). The browser suite follows the live redirects.

**Not mapped, deliberately:** `/policies/privacy-policy`, `/policies/terms-of-service`, `/policies/legal-notice`. They have no equivalent page yet. Add the pages (legal copy from the owner), then add the redirects. Until the domain moves, none of this is exercised in production.

## Search-intent notes (hypotheses, not data)
No search volumes were fetched or are claimed. The catalogue and the original brand copy suggest these intents to validate once Search Console has data:
- product-type queries: thobe (Saudi, men's, white), shemagh (embroidered, black, red), kufi / prayer cap, prayer mat, Islamic menswear UK;
- occasion queries already in the brand voice: Jumu'ah, Eid, masjid.

The pages already carry these terms naturally in titles, headings and product copy. **Do not add keyword copy** without the owner supplying wording. After 4 to 8 weeks of impressions, use Search Console Queries to decide which terms deserve fuller descriptions.

## Owner setup (nothing below has been done)
1. **Vercel:** set `NEXT_PUBLIC_SITE_URL=https://yaqeencollective.com` for Production. Confirm Production has `VERCEL_ENV=production` (automatic).
2. **Domain move:** only when ready (Shopify stays live until then): point DNS, then check `https://<domain>/robots.txt` shows `Allow: /` and `/sitemap.xml` loads.
3. **Search Console:** add the domain property (DNS TXT), submit `/sitemap.xml`, inspect the home and one product URL, watch Coverage and the Redirect report for the old Shopify URLs.
4. **Merchant Center:** create the account, verify the domain, add `/feeds/google.xml` as a scheduled fetch **only after** checkout is live and prices/shipping are final (the £3.95 UK delivery price is provisional).
5. **Analytics:** set `NEXT_PUBLIC_ANALYTICS=on` only when a consent banner policy is approved; purchases require the Stripe webhook (not built).
6. **Reviews:** import genuine Judge.me reviews (`scripts/import-judgeme.mjs`); rich-result star ratings then appear automatically.
7. **Rich Results Test:** paste one live product URL after launch; expect Product (without Offer until payments go live) and BreadcrumbList.

## Validation performed
- Unit (`tests/seo.test.ts`): titles unique, product descriptions 70 to 230 characters, no em dashes; JSON-LD parses and obeys the truthfulness rules; preview indexing policy including the real `headers()` output; redirect map validity.
- Browser (`tests/e2e/seo.cjs`): canonical, robots, sitemap URLs resolve (200) and the feed parses; JSON-LD present in the HTML without JavaScript; live redirect behaviour including a loop guard.
- **Not done:** Google's Rich Results Test or Search Console (needs a public URL), so rich-result eligibility is **unverified**.
