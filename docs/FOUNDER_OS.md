# Yaqeen Founder OS: permanent specification (founder directive, 30 Dec 2026)

Yaqeen is an Islamic media-led clothing, lifestyle and gifting brand. Three pillars under one identity: **Media** (educate and inspire), **Community** (connect and retain), **Store** (quality products). The content earns attention, the community builds relationships, the products generate revenue. The founder works full-time: everything built must have a destination, an owner, a status and a next action inside the dashboard, never only in a chat.

## Where things live (all in the existing dashboard, `/admin/growth`, installable as an app, see `docs/FOUNDER_APP.md`)
- **Content** tab: the delivery queue (`src/lib/content-queue.ts`, `data/whatsapp-plan.json`, `data/content-winter.json`). Each item: finished image(s), caption, hook, hashtags, CTA, UK time, sources, link, status (draft, ready, published, skipped). Prepared is never published: only the founder marks published. Inspiration library for references (table `creative_references`).
- **Approvals**: the single queue (`ai_approvals`). Agents and journeys propose; humans approve, hash-bound.
- Overview, Promotions, Referrals, Emails and journeys, Partners, Creators and calendar tabs as built.
- **Morning email** (`src/lib/daily-briefing.ts`, run from the cron): "Post these today — WhatsApp + Instagram", or "Yaqeen — Approval required". One email per UK day, at or after `config.notifications.hourUK` (default 7), to `FOUNDER_EMAIL`. Sends nothing when there is nothing to post or approve.

## Safeguards (never relax without the founder's explicit word)
Agents may research, draft, prepare, classify, report and create internal tasks. They need approval for: publishing unverified religious content, financial commitments, paid generation or advertising, bulk promotional messages, partnership commitments, discounts, giveaways, price changes, supplier orders, sensitive customer messages. No unofficial WhatsApp or social automation, no scraping, no credential handling. Every execution is recorded. Do not claim a storyboard or prompt is a finished video; do not buy video-generation credits without approval.

## Religious standard (permanent)
Primary sources: quran.com and sunnah.com. Supporting: abuaminaelias.com, faithinallah.com; reliable tafsir and Seerah for context. Prioritise Sahih and Hasan. For every claim record: Arabic (typeset, never image-generated), exact reference, translation and translator, collection and number, grading and who graded it, URL actually consulted, verification date, and whether wording is quotation, translation or paraphrase. Never fabricate; disclose when a source was unreachable (sunnah.com blocks automation: use the open hadith dataset and say so). Disputed fiqh goes to human or scholarly review. Religious content is never used to pressure a purchase.
**Contextual relevance:** every Islamic post must have a reason to appear on that day, audience and format. Friday content relates to Jumu'ah (ghusl, early arrival, clean clothing, khutbah etiquette, salawat, Surah Al-Kahf, virtues of Friday) and each practice is verified before it is recommended. Ramadan content relates to Ramadan; Eid to Eid. Hijri dates that depend on moon sighting are marked provisional. Do not invent significance for days, nights or numbers. **Known gap (30 Dec 2026):** the current 30-day WhatsApp plan has verified wording but its Friday reminders are general (for example Qur'an 94:5-6 on 1 Jan), not Jumu'ah-specific; replace with a verified Jumu'ah series.
Series: Jumu'ah, Revive a Sunnah, Lessons from the Qur'an, Seerah Lessons, Stories from the Qur'an, Forgotten Etiquette, The Muslim at Work, Ramadan Ready, Brotherhood and Character.

## Media and video
Do not depict the Prophet ﷺ or any prophet; use landscapes, architecture, maps, objects, narration, typography. No invented dialogue or history. Music-free: narration, ambience, natural sound; no recitation as decoration. Original recurring faceless characters in the Refined Heritage palette; real product references only; no invented product features; no final Winter product advertising until authentic photography exists (design visualisations carry a disclosure). Each video: three hooks, strongest opening in the first 2 to 3 seconds, verified script, storyboard, continuity notes, captions, narration plan, ending, platform caption. Weekly mix to start: 40% education and reminders, 25% relatable lifestyle, 20% product education, 10% community and behind the scenes, 5% direct offers; adapt to measured performance. Validate quality before volume: 3 formats, then 10 to 15 finished videos, then 3 to 5 a week, then daily.
**Production status:** static posts, carousels and stories are produced here (Playwright and typography). Animated video needs an external generator: none is connected, none is bought. Evaluating tools (consistency, motion, rights, cost per video, API) is a pending task that needs the founder's approval before any spend.

## Creative Intelligence Library
Founder adds links, screenshots, prompts and notes (Content tab, Inspiration library; Android share target works). Analyse observed facts separately from interpretation; use only publicly visible metrics for other creators; extract principles, never copy characters or scripts. Reference sites: air.inc (asset library workflows), stellar.org (storytelling and typography), baian.ai (desktop QR handoff interaction; an original Yaqeen version could serve Channel invites and app install). Founder feedback is stored as preferences in project documentation; the model is not retrained.

## Agent responsibilities (reuse `src/lib/agents/registry.ts`, no duplicates)
content (research, scripts, calendar), social (export and status), creators (discovery and outreach drafts), affiliate (commission), retention (journeys), reviews, seo, operations (stock), finance, founder (daily and weekly briefing), ramadan. Everything they prepare lands in Approvals or the Content queue.

## Phase status (30 Dec 2026)
Operational: Today home, Content queue, Approvals, morning email, test briefing, push (needs a device to enable it), Inspiration library, installable app, Growth hub, promotions simulator, referrals, journeys (propose only), partner commissions, payouts record. Our story, Community and WhatsApp pages use the dust artwork. Jumu'ah series (4 verified Fridays) loaded. Not built: Hijri calendar library, performance feedback loop, animated video production, Ramadan, Eid and gifting pages, creator shortlist of 30, Ramadan and 404 dust pages.


## Content rules added 30 Dec 2026 (permanent)
- Colourways: black, ivory, charcoal only (see CLAUDE.md). Apple-plain copy, no slogans.
- Evidence: every Qur'an or hadith item shows reference, translator, grade, consulted date and a source link in the Content tab; nothing is posted without it. New references each day from quran.com and the hadith dataset that mirrors sunnah.com; no repeats.
- Weekly plan: `npx tsx scripts/weekly-plan.ts`, written to `docs/WEEKLY_PLAN.md`. Extend the reminder library by adding entries to `scripts/build-reminders.cjs` and running it.
