# CLAUDE.md — Yaqeen Collective Web Platform

Read this file in full before writing any code. It captures every architectural decision, constraint and convention agreed in previous sessions.


**This file is the concise rulebook (about 200 lines). Detail was moved verbatim into `docs/claude/*` and skills; read the matching reference file before touching that area.**

## Index: read before you work on...

| Area | Read | Verified state lives in |
|---|---|---|
| UI, type, motion, creative direction, steps 6-21 | `docs/claude/design-and-motion.md`, `DESIGN.md`, `DIRECTION.md`, `PRODUCT.md` | `PROGRESS.md` |
| Creative phase (cinematic homepage), imagery exception | `docs/CREATIVE_VISION.md`, `docs/PHOTOGRAPHY_BRIEF.md` | `PROGRESS.md` |
| Cart, Stripe, Supabase, orders, stock, VAT, shipping, reviews, admin, winter/gifting, Part 2-4D | `docs/claude/commerce-and-operations.md` | `PROGRESS.md`, `docs/FOUNDER_SETUP.md` |
| AI agents, spend caps, approvals, cost principle, security review, knowledge base | `docs/claude/ai-operations-and-cost.md`, `docs/ROADMAP_24_33.md`, `docs/COST_PRINCIPLE.md` | `PROGRESS.md` |
| Figma, Playwright, Taste/Impeccable toolkit, browser testing | `docs/claude/dev-tooling.md` | `docs/THIRD_PARTY_SKILLS.md` |
| Third-party skills, plugins, MCP servers | skill `vet-third-party-skills` first, then `docs/KNOWLEDGE_BASE.md` | `docs/KNOWLEDGE_BASE.md` |
| Content calendar, creators, affiliates, commission, gifting economics, carousel/video tools (Part 2A) | `docs/ACQUISITION_ENGINE.md`, `docs/SOCIAL_INTEGRATIONS.md`, `docs/CREATOR_RESEARCH.md`, `docs/PART_2A_MIGRATIONS.md`, `docs/PART_2A_FOUNDER_CHECKLIST.md`, `docs/VIDEO_WORKFLOW.md`, `docs/HIFDH_PARTNERSHIP.md`, `docs/REPO_PRIVATE.md` | `PROGRESS.md` |
| Commercial launch, readiness gate, photography standard, contingency mode | `docs/FOUNDER_LAUNCH_CHECKLIST.md`, `docs/LAUNCH_AUDIT.md`, `docs/PRODUCT_READINESS.md`, `docs/PHOTO_AUDIT.md` | `PROGRESS.md` |
| **Permanent post-launch order, every requirement's status (Steps 24-33, 15 agents, phases 1-6)** | `docs/MASTER_ROADMAP.md` (read before choosing what to build next; update statuses there) | `PROGRESS.md`, `docs/MASTER_ROADMAP.md` |
| **Any email, template, campaign, CRM message or AI-generated copy** | `docs/EMAIL_STYLE_GUIDE.md` (permanent voice and quality checklist), `src/lib/email-design.ts` | `docs/MASTER_COMPLETION_CHECKLIST.md` |
| **Founder OS, content delivery, morning email, installable app, Islamic media strategy, religious standard, creative library, agent duties (founder, 30 Dec 2026)** | `docs/FOUNDER_OS.md`, `docs/FOUNDER_APP.md`, `docs/BRAND_HERITAGE.md`, `docs/FOUNDER_STATUS.md` | `docs/FOUNDER_OS.md` |
| Finding code in this repo | `grep -n "<name>" docs/INDEX.md` (generated; `npm run index` after adding files; skill `codebase-map`), then read only the lines needed | `docs/INDEX.md` |

## Standing guardrails (digest; the detail files are authoritative)
- **Honesty:** state the verification level (unit, real local Postgres, local browser, test service, deployed preview, real device, live). Nothing has touched live Stripe, Resend or real customers; do not call checkout, email, agents or scheduling "working" beyond what was observed. Never declare success because code compiles; verify in a browser.
- **Approval required, always:** merging to `main`, DNS, live payments, genuine orders, cancelling Shopify, switching purchasing on, the 10% incentive, emailing real customers, any purchase or plan upgrade (only the approved one-off $5 API credit), changing repository visibility, changing global Claude settings (e.g. Advisor stays off until the founder enables it), installing unvetted skills/plugins/MCP servers, external marketing communications, Google Reviews work (deferred).
- **Money and law:** GBP only; not VAT-registered (no VAT wording); commercial numbers have one source (`site.json`/`config.shipping`, never literals in components or copy); no invented reviews, ratings, claims, handles, stats, delivery times; prices and availability never trusted from the browser.
- **Security:** no secrets in git or `NEXT_PUBLIC_`; the GitHub repo is public until the founder changes it, so no credentials, backups or customer/employer data in it; service-role key server-only; every `/api/admin/*` route uses `withAdmin`; admin writes are audited; agents propose and humans approve (hash-bound), no agent sends, posts, pays or edits live data.
- **Cost:** maximum value, minimum expenditure (`docs/COST_PRINCIPLE.md`); all model calls through `generate()`; Haiku 5.5 default; every agent paused until the founder activates; caps are maximums.
- **Design:** premium black/white, gold only as a whisper, no cards except where functional, no decoration, Inter (Cormorant for hadith only), `.t-*` scale, tokens for motion, no em dashes in visible copy, original brand copy only, no stock imagery (generated conceptual environments, backgrounds and light are allowed only under the controlled exception in `docs/CREATIVE_VISION.md` section 3: real photography stays the source of truth for products, nothing generated is presented as the product).
- **Project separation:** Yaqeen, Reachdesk (employer, separate, no employer material in this repo) and future businesses stay separate. Universal skills live in the private bundle, not here.
- **Permanent execution order (founder, 13 Dec 2026):** Phase 1 commercial launch, then Phase 2 (Steps 24-25), 3 (26-27, incl. migrations 022/023 via an authorised route), 4 (28-29), 5 (30-31), 6 (32-33), as set out in `docs/MASTER_ROADMAP.md`. This is a change of order, not a cancellation: deferred work is never silently dropped; all 15 agents stay required and must have genuine workflows before being called operational; built is not operational and a mocked test is not an integration. After launch and the live checks, resume at the next milestone in that file without asking the founder to reconstruct requirements. Portable prayer mats are private (`launch.privateProducts`); future products stay private; no automatic gifting rules without approval. **Partnerships (founder, 18 Dec 2026):** no Hifdh Club partnership is assumed; the strategy covers event sponsorships, masjids, Qur'an academies, scholars and creators, conferences, nikah and wedding businesses, institutional gifting and wholesale; product-in-kind first, sustainable affiliate terms next, cash only after a measured return; every external message, commitment and spend needs founder approval; it does not delay launch (see MASTER_ROADMAP.md, Partnership section). **B2B (founder, 19 Dec 2026):** Yaqeen may become primarily B2B (clothing and premium Islamic gifting) while the retail storefront stays unchanged; it is Phase 1B in MASTER_ROADMAP.md, starts the moment the website is operational and never delays launch; no unvalidated product and no wholesale price is ever published (quotes are private and founder-approved). **Email, Sales and Procurement Agent (founder, 19 Dec 2026):** agent 16, Phase 1C in MASTER_ROADMAP.md, starts only after hosting and payment verification and the first successful model run, never delays launch; draft-only first; it never places an order, accepts terms, moves money, sends or commits spend without explicit founder approval; it uses only the Yaqeen mailbox and Yaqeen data (never Reachdesk material or the coding-tool Gmail connector); no new paid CRM or email platform.
- **Types:** run `npm run typecheck` (it generates Next route types first; plain `tsc` fails on a clean clone with `LayoutProps`/`PageProps`). Phase 1C code lives in `src/lib/outreach/*` (gate, crm, gmail, propose); the Gmail module has no send function by design. Migrations 024 and 025 are applied live (19 Dec 2026); the founder screen is `/admin/outreach`; fixture e2e: `npm run e2e -- outreach` (see the header of `tests/e2e/outreach.cjs` for the build). Migration 026 (Gmail, landing links) is applied live; 027 (link engagement, duplicate-claim index) and the pilot data fix are applied live (19 Dec 2026). Weekly Insights is `active` (rules, £0, unscheduled). Gmail calls are allow-listed to read and draft only (`isAllowedGmailCall`). Activation steps: `docs/EMAIL_SETUP.md`. Approvals are shown readably (`src/lib/agents/proposal-view.ts`); approved concepts can be developed into production packs (`creative-brief.ts`, op `develop_brief`, about 1p, no media generated). Launch host: **Vercel Pro (founder approved 19 Dec 2026; Hobby is non-commercial, so never take real orders on it); Railway is a future cost option only, not a launch requirement.** Buy plain Pro (not the Holiday Bundle, not the trial); budget about £18 to £20 incl. VAT; Spend Management budget $30 with pause. The one ordered founder checklist is at the top of `docs/FOUNDER_LAUNCH_CHECKLIST.md`. Model replies: `generate()` requests structured output, checks `stop_reason` (a cut-off reply is a billed failure, never success), allows one bounded repair, and JSON workflows ask for effort `low`; never lower `maxOutputTokens` below what the schema needs. Data fixes must never contain DELETE (Supabase flags it and the founder declined one); use additive inserts and UPDATE with a WHERE. Landing check: `npm run e2e -- landing` (see `tests/e2e/landing.cjs` header; uses `tests/e2e/mock-supabase.cjs`). Phase 1D (creative production, paid generation off) is in MASTER_ROADMAP. Outreach agents use the registered `wholesale` and `supplier` keys. Needed from the founder before live use: `ANTHROPIC_API_KEY`, `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET`, `GMAIL_TOKEN_KEY`.
- **Founder OS (permanent):** all work has a destination in `/admin/growth` (Content queue, Approvals, hubs); never leave deliverables only in chat. Prepared is not published. Islamic content must be contextually relevant (Friday means Jumu'ah) and pass the religious standard in `docs/FOUNDER_OS.md`; no depiction of prophets; music-free; no unverified Arabic from image models; Winter product ads wait for real photography; no video-generation spend without approval. Run the production build (`npm run build`) before pushing: dev mode hides prerender errors.
- **Social and WhatsApp artwork (founder, 30 Dec 2026, permanent):** only the three colourways black (#0B0A09), ivory (#EDE3CC) and charcoal (#242320) with one flat gold, Inter, hairline rules, no gradients, glows, grain, frames or shadows, Apple-plain copy; rotate them so a run of posts is never identical (`scripts/lib/cream.cjs`). **Evidence rule:** never produce or schedule a Qur'an or hadith post without its verified reference, translator, grade, source link and consulted date (shown beside every item in the Content tab; `tests/content-queue.test.ts` fails otherwise); take new references from quran.com and the sunnah.com-mirroring hadith dataset every time, never repeat one (`scripts/build-reminders.cjs`), and always give the founder the weekly plan (`npx tsx scripts/weekly-plan.ts`, `docs/WEEKLY_PLAN.md`). Channel followers cannot reply (they react and vote), so calls to action say react or vote. Every Qur'an citation (poster footer, caption, email) names the Surah and gives its number and ayah, for example Surah Ar-Ra'd 13:28 · سورة الرعد, with the Arabic Surah name wherever the poster has room (`surahCite` in scripts/lib/cream.cjs, `data/surahs.json`). Sources go in their own "Source" block at the bottom of a post or caption (reference, translator, quran.com or sunnah.com link), never inside a sentence. Arabic in images only via the system Naskh font and only without Quranic annotation marks.
- **Editorial standards (founder, 30 Dec 2026, permanent): read `docs/EDITORIAL_STANDARDS.md` before any Islamic content.** Sahih only by default (Hasan flagged, never silently used), Bukhari and Muslim first; every item has a verification record (Qur'an: Surah English and Arabic, Arabic, translation and translator, tafsir work, context; hadith: collection, number, grading and grader); claims tagged quotation/translation/paraphrase/explanation/reflection/disputed; no default verses (94:5-6, 2:286, 13:28, 2:153, 3:173, intentions) and no repeat within 90 days, including by theme; Jumu'ah content must be about Jumu'ah and rotate; AI verification is not scholar approval and sensitive fiqh needs scholarly review; weekly Monday package with statuses (`docs/EDITORIAL_AUDIT.md`, `docs/WEEKLY_PACKAGE_*.md`). **Weekly import:** the ChatGPT package is imported in the Content tab (Import weekly content; `docs/EDITORIAL_IMPORT.md`, `src/lib/editorial-import.ts`); religious text is never rewritten on import, a change sends the item back to verification, and verification, artwork, approval and publishing are four separate statuses.
- **Workflow:** commit to `claude/youthful-edison-vkgmg0`, no PRs unless asked, keep PROGRESS.md current, one change at a time, verify before reporting.

---

## Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 16.4.6 (App Router, Turbopack) |
| Language | TypeScript 5, strict mode |
| Styling | Tailwind CSS 4 (`@theme` block, CSS variable injection) |
| Font | **Inter** (the original Shopify/Horizon theme font) with optical-size axis (`--font-sans-face`) · Cormorant Garamond italic (`--font-cormorant`, hadith only) |
| Commerce (current) | Local adapter — `data/catalogue.json` (`COMMERCE_PROVIDER=local`) |
| Commerce (ready, untested live) | Supabase adapter `adapters/supabase.ts` (`COMMERCE_PROVIDER=supabase`) + `scripts/seed-supabase.mjs` |
| Auth / DB | Supabase (`@supabase/supabase-js ^2`) |
| Payments | Stripe Checkout Sessions (`stripe ^17`, `@stripe/stripe-js ^4`) |
| Hosting | Vercel (GitHub → auto-deploy) |
| Repo | https://github.com/yaqeencollective/yaqeen-collective |
| Branch | `main` |

---

## Environment variables

See `.env.example`. Copy to `.env.local` for local dev (never commit `.env.local`).

```
COMMERCE_PROVIDER=local
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=
STRIPE_SECRET_KEY=
STRIPE_WEBHOOK_SECRET=
NEXT_PUBLIC_SITE_URL=https://yaqeencollective.com
```

**Security rules (never break these):**
- No Stripe/Supabase secret keys with `NEXT_PUBLIC_` prefix.
- `.env*` files are git-ignored except `.env.example`.
- Preview deployments are `noindex`.
- Never hard-code review text. **No rating is shown until genuine reviews are imported** (Step 10): the home reviews band and the PDP star line render only when `data/reviews.json` is non-empty; `site.json` aggregates are then the headline. Reviews come from Judge.me only.

---

## Key files

```
src/app/            layout (font, header, bag, footer) · page (home = config.sections) · shop · collections/[handle]
                    products/[handle] · search · cart · checkout/success · pages/[slug] · api/checkout
src/components/     nav · search-overlay · logo · bag-drawer · bag-line · bag-summary · product-card (Card/Grid/Rail)
                    quick-add · purchase-panel (options + pinned buy bar) · product-gallery · accordion · category-tabs
                    sections/index (homepage section renderer) · ui/{button,icons,reveal,placeholder,smart-image,media,hero-video}
src/context/        bag-context (external store)
src/lib/            commerce/{index,types,checkout,adapters/{local,supabase}} · content/{index,types,sections,slots}
                    search · supabase/{client,server} · stripe · use-checkout · format
data/               catalogue.json (products) · content.json (media, sections, announcement, nav) · site.json (brand, policies, shipping, review aggregates)
docs/               SETUP.md · MEDIA.md      scripts/  seed-supabase.mjs · encode-hero.sh
supabase/migrations 001, 002      tests/ (vitest: catalogue, checkout, supabase mapping + content merge, bag, search, sections)
```

## Next.js 16 patterns (critical — deviating causes build errors)

```ts
// Page props — params and searchParams are Promises
export default async function Page({
  params,
}: {
  params: Promise<{ handle: string }>;
}) {
  const { handle } = await params;
}

// Server action imports in client files — type-only
import type { BagItem } from "@/context/bag-context";

// No useActionState for cart — replaced with Context dispatch
```

---

## What NOT to do

- Do not add Shopify back. It is fully removed (adapter, cart actions, cart cookie deleted). Product photos/hero video still use Shopify-CDN URLs until re-uploaded to Supabase Storage.
- Do not trust prices/availability from the client. Do not hydrate the bag in an effect (see Cart).
- Do not put "upload here" text in public placeholders; they must read as quiet negative space.
- Do not reintroduce cards, rounded photo tiles, glass panels, the mihrab/lattice/Arabic-glyph decorations, the floating dock, or gold fills/eyebrows. Gold is a whisper.
- Do not hard-code homepage copy, imagery or ordering in components — put it in `content.json` sections/media (dashboard-compatible).
- Do not serve a raw 4K file as the hero; encode renditions (`scripts/encode-hero.sh`).
- Do not read `searchParams`/`cookies()` outside `<Suspense>` (Cache Components build error — see `checkout/success/page.tsx`).
- Do not use `useActionState` for cart operations.
- **The storefront design is frozen at commit 9f2e214 (founder decision, 10 Dec 2026).** Wording, typography (Inter), layout, navigation, animations and product pages stay exactly as they are. Do not propose, preview or apply creative or visual refinements unless the founder asks for them in their own words. The Creative A, design-recovery and milestone-review experiments were cancelled and their routes removed (history keeps them). Work now goes to business functionality, AI agents and launch.
- Do not use serif (Cormorant) outside hadith/scripture, and do not set heading sizes by hand — use the `.t-*` scale.
- Do not use `new Date()` in server components (causes prerender warning). Use static values or client components.
- Do not commit `.env.local` or any file containing real keys.
- Do not hard-code review content (ratings/text); do not show the `site.json` aggregate while `data/reviews.json` is empty.
- Do not declare success because code compiles — verify in the browser.
