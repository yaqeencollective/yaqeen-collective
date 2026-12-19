# Product

<!-- impeccable:product-schema 1 -->

> Written from the repository's own documentation (CLAUDE.md, DESIGN.md, PROGRESS.md, `data/site.json`) because the owner delegated the init questions to those documents. Nothing here was invented; items marked **(inferred)** are drawn from repo evidence and should be confirmed by the owner. No interview round with the owner has happened yet.

## Platform

web

## Users
- Shoppers of modest, Islamic menswear and everyday essentials, primarily in the UK, buying for the masjid, Jumu'ah, Eid and everyday wear (copy from the original product pages). **(inferred)** Many browse on phones, which is why mobile is the primary design target.
- Gift recipients and creators invited privately to claim a complimentary piece (`/gift/[token]`), and wholesale/partnership enquirers.
- The founder/owner, who manages content, media and (later) orders and who must be able to change homepage content without code edits.

## Product Purpose
Yaqeen Collective is a Deen-driven British Muslim lifestyle brand creating thoughtfully selected menswear and everyday Islamic essentials: shemaghs, thobes, kufis and practical salah essentials, chosen around quality, modesty and purpose. This site replaces the original Shopify store with a custom Next.js storefront (local catalogue now, Supabase later) and Stripe Checkout. Success = a trusted, fast, honest purchase flow plus a growing, consented community.

## Positioning
"Designed with intention. Worn with Yaqeen." A British Muslim brand whose range is selected around quality, modesty and purpose rather than trend. Existing original copy is the only authoritative brand voice.

## Operating Context
- Hosting on Vercel (GitHub auto-deploy); redesign lives on branch `claude/youthful-edison-vkgmg0`; `main` still holds the original design and must not be touched without approval.
- Content is data: `data/content.json`, `data/catalogue.json`, `data/site.json` (Supabase `site_content` rows when live).
- Free UK delivery threshold £50 (provisional) and £3.95 UK standard price are placeholders awaiting owner confirmation. International standard £6.95.

## Capabilities and Constraints
- Cart is a client-side external store; prices and availability are re-validated server-side at checkout; Stripe Checkout Sessions (not yet live — no keys).
- Supabase-backed forms (community signup, partnerships, Ramadan interest, gift claims) answer 503 honestly until credentials exist. No email is sent anywhere yet. Analytics is off until enabled and consented.
- **Undecided / needs owner:** real UK shipping price and threshold, YouTube URL, Supabase/Stripe credentials, approval and margin check for any signup incentive (default OFF, `approved: false`), Judge.me CSV export, true 4K hero source (only 1080p exists).
- Not built (planned only): /admin dashboard, Stripe webhook → orders, email sending, bundles, Gift Studio, shoppable video, referrals, AI agents.

## Brand Commitments
- Logo = the Arabic calligraphic mark alone (header, footer, landing/gift pages only). No Latin wordmark, no invented taglines.
- Motto and copy come from the original brand copy only; the owner supplies any new copy. No invented story or collection descriptions.
- Never claim what isn't operational (payments, stock, discounts, gifts, reviews). Marketing consent is never implied.
- Approval required from the owner before: merging to main/production, changing DNS, cancelling Shopify, activating live payments, purchasing subscriptions/services, or activating giveaways, discounts or outreach.

## Evidence on Hand
- Aggregate rating 4.97 from 32 reviews (`data/site.json`); **no individual review text exists in the repo** (`data/reviews.json` is empty) — do not author any.
- Owner's hero video (1080p master at `media-masters/hero-master-1080p.mp4`, never served) and product photography on the Shopify CDN until re-uploaded.
- Social: Instagram and TikTok handles in `site.json`; YouTube absent.
- Absent and not to be fabricated: customer testimonials, press, long-form story, collection descriptions, sizing copy beyond what exists.

## Product Principles
1. Honesty first: an operational claim appears only when it is true.
2. The owner can change content without developers (data-driven sections, future dashboard).
3. One clear primary action per screen; never delay buying.
4. Respect the visitor: no forced accounts, consent-gated measurement, no dark patterns.
5. Original brand voice over novelty; the owner supplies new words.

## Accessibility & Inclusion
Contrast AA on the dark theme; honour `prefers-reduced-motion`; keyboard-visible focus; touch targets at least 44px; usable on phones and with Data Saver. Arabic text appears in brand imagery. **(inferred)** Right-to-left support is not currently required by the repo.


## Commerce independence (Part 4, Dec 2026)
The shop is being made independent of Shopify: own catalogue, orders, stock, dashboard and transactional email on Next.js, Vercel, Supabase and Stripe. The owner is a founder running the business alone, so the dashboard leads with what needs a human, shows only real data, and never implies a promise (delivery time, stock, discounts, reviews) the business has not approved. Owner checklist: `docs/FOUNDER_SETUP.md`.
