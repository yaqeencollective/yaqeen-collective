# Integration architecture

Goal: the storefront never talks to a vendor directly. Everything crosses one of three seams, so a provider can be swapped without touching UI. **Status key:** ✅ built · 🧪 built, needs live credentials · 📐 designed · ⏳ future.

## Seams
| Seam | Contract (in repo) | Current implementation | Swap-ins |
|---|---|---|---|
| Commerce | `CommerceProvider` (`lib/commerce/types.ts`) | ✅ local JSON, 🧪 Supabase | — |
| CRM / email | `CrmProvider` + `CustomerEvent` (`lib/crm/events.ts`) | ✅ no-op; events → Supabase `customer_events` | Resend / Brevo (send), Klaviyo or HubSpot only if volume justifies |
| Measurement | `track()` + `/api/events` (`lib/analytics.ts`) | 🧪 off unless `NEXT_PUBLIC_ANALYTICS=on` + visitor consent | Plausible/PostHog (consent-gated) if SQL funnels outgrow us |

## Event pipeline (📐 designed, tables ✅ in migration 005)
1. **Ingest** — every inbound webhook (Stripe, email provider, TikTok Shop, Gmail push) hits `/api/webhooks/<provider>`: verify signature → `INSERT INTO webhook_events (provider,event_id,…)`. The `(provider,event_id)` unique key is the **dedupe**; a conflict means "already seen" → 200 and stop.
2. **Process** — a worker (Vercel Cron, every 5 min) selects `received|failed` rows whose `next_attempt_at <= now()`, runs the handler, marks `processed`; on error increments `attempts`, sets `next_attempt_at = now() + 2^attempts min`, and after 6 attempts sets `dead` (surfaced in /admin). Handlers are idempotent (upsert on natural keys, e.g. `orders.stripe_session_id`).
3. **Audit** — every admin change, automation and agent action writes `audit_log(actor, action, subject, detail, approved_by)`.
4. **Fan-out** — handlers emit `CustomerEvent`s; the CRM adapter subscribes. Nothing else reads vendor payloads.

Purchases and revenue come **only** from the verified Stripe `checkout.session.completed` webhook → `orders` (never from the browser). Contribution margin = order totals − COGS (per-variant cost, set in /admin) − Stripe fees − shipping paid.

## Provider evaluation (UK, current as of Dec 2026 — verify pricing before buying)
| Need | Pick now | Why / watch-outs |
|---|---|---|
| Transactional + marketing email | **Resend** (or Brevo) behind `CrmProvider` | Official API, UK/EU sending, free tier covers launch; Brevo adds built-in campaigns + SMS. One of them, not both. |
| CRM / pipelines | **Supabase tables** (+ later HubSpot free CRM for B2B only) | Avoid paying twice; separate pipelines already modelled (retail, subscribers, wholesale, creators, suppliers). |
| Business Gmail | Google Workspace API (OAuth) read-only labels first | Drafts only; no auto-send. |
| Instagram / TikTok publishing | Meta Graph API (Instagram Content Publishing, business accounts) / TikTok Content Posting API (app audit required) | Both require app review; schedule via drafts the owner approves. Start with manual posting + generated assets. |
| TikTok Shop | Not assumed available for UK sellers — confirm eligibility in Seller Center before any build | Feed via Merchant-style catalogue when approved. |
| Google Merchant Center | ✅ `/feeds/google.xml` prepared (not submitted) | Free listings; submit when owner approves. |
| Search Console | Verify by DNS/HTML tag when the production domain is switched (owner action) | No code needed beyond sitemap ✅. |
| Analytics | ✅ own first-party, consent-gated | Avoid GA4 unless needed (consent + cost of compliance). |
| Social scheduling / AI content | Draft queue in /admin; vendor API per network, no third-party scheduler | Avoids another subscription. |
| Supplier / B2B research | Agents draft; human sends | Rate-limited, logged. |
| AI shopping protocols (ACP/UCP etc.) | ⏳ UK availability **unverified** | Clean `Product` model + feed should make this an adapter later. |

## Security rules for every integration
Secrets only server-side env vars (no `NEXT_PUBLIC_` secrets) · webhook signatures verified · least-privilege API scopes · per-integration spend/rate limit · PII never sent to an AI model unless the owner enables it per agent · purge gift addresses after delivery · retention policy for events (e.g. 26 months).

## Agents (📐)
Content · Creator · B2B Sales · Supplier · Retention · Growth · Founder. Each: read-only data scopes, outputs are **drafts** in an approval queue, monthly spend cap, `audit_log` entries, kill switch. No autonomous sending, publishing or purchasing. Order of build: Founder (daily digest from real orders/enquiries) → Retention → Creator/B2B drafting → Content → Supplier → Growth.
