# Setup & deployment — what you need to do

Everything here needs your own login, so it has to be done by you. About 30 minutes in total.

## 1. GitHub (code)
1. Create a free account at github.com if you don't have one.
2. Create a **private** repository named `yaqeen-web` (no README).
3. Upload this project: `git remote add origin https://github.com/<you>/yaqeen-web.git && git push -u origin main`
   (or connect GitHub to Claude and ask me to push it).

## 2. Shopify Storefront API token (live products + checkout)
1. Shopify admin → Sales channels → add the **Headless** channel (free, by Shopify).
2. Create a storefront → copy the **private access token**.
3. Don't paste it into chat. Put it only in Vercel (step 3) and your local `.env.local`.

## 3. Vercel (hosting)
1. Sign up at vercel.com with your GitHub account (Hobby is free; Pro is needed for commercial use).
2. Import the `yaqeen-web` repo.
3. Add environment variables (Production + Preview):
   - `COMMERCE_PROVIDER` = `shopify`
   - `SHOPIFY_STORE_DOMAIN` = `yaqeen-collective.myshopify.com`
   - `SHOPIFY_STOREFRONT_PRIVATE_TOKEN` = (the token)
   - `SHOPIFY_API_VERSION` = `2026-10`
   - `NEXT_PUBLIC_SITE_URL` = your staging URL for now
4. Deploy. You get a staging URL like `yaqeen-web.vercel.app`, which is not indexed by Google.

## 4. Fix these in Shopify before go-live (from the audit)
- An-Nur compare-at price; Al-Bahiyyah compare-at £0.00.
- Rename handles: prayer mat → `portable-pocket-prayer-mat`, Ar-Rawdah → `ar-rawdah`, white kufi → `masri-banded-kufi-white` (tick "create redirect").
- Merge Shemaghs / Signature Shemaghs into handle `signature-shemaghs`; create a `prayer-essentials` collection.
- Add SKUs, product weights and alt text; add One Size / Large to kufis.
- Confirm the shipping policy (UK only, or international?).

## 5. Go live (later — not yet)
Point yaqeencollective.com's DNS to Vercel and set **Shopify checkout to a subdomain** (e.g. `checkout.yaqeencollective.com`). Do this only after staging is signed off.

## Later stages
- Stage 2: design system (type, colour, components, real photography).
- Stage 3: Supabase (accounts, wishlists, image storage), Judge.me reviews, Klaviyo, analytics with consent.
- Stage 4: evaluate Medusa vs Shopify vs Stripe Checkout for independent commerce.
