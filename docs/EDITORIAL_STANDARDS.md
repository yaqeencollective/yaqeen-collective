# Yaqeen editorial standards (founder brief, 30 Dec 2026, permanent)

Condensed from the founder's "Islamic editorial, dawah, media and creative intelligence system" brief. It governs every Islamic item in the Content tab, the daily reminders, the Jumu'ah series, emails and video concepts. The AI is a research assistant, not a scholar: it never issues fatwas, and AI source verification is not scholar approval.

## 1. Sources and grading (hard gates)
- Qur'an: quran.com (Arabic text_uthmani, recognised translation, surrounding verses, tafsir). Hadith: sunnah.com; it blocks automation, so the open dataset that mirrors it (fawazahmed0/hadith-api) is used and disclosed. Supporting: abuaminaelias.com, faithinallah.com. Never claim a source that was not actually accessed; if inaccessible, mark pending.
- Default standard: Sahih. Bukhari and Muslim first, other collections only with a recorded Sahih grading. Hasan is flagged separately for review, never silently included. Where graders differ, prefer a less disputed alternative. No weak or fabricated narrations, no social-media quotes as evidence.
- Sensitive aqeedah, fiqh, halal/haram or contested matters need qualified scholarly review. No manufactured controversy, no labelling scholarly differences as bid'ah.
## 2. Verification record (every item)
- Qur'an: Surah name (English and Arabic), surah:ayah, exact Arabic, translation and translator, URL, tafsir text and its scholar/work (Ibn Kathir (Abridged) via quran.com tafsir 169 is the default consulted), surrounding context, and a clear split between what the verse says and any practical reflection.
- Hadith: collection, number, book/chapter where useful, Arabic, translation, grading and who graded, URL, context and scholarly explanation.
- Scholar clips: name, lecture, URL, timestamp, transcript, context, supporting evidence, sharing permission.
- Every claim is tagged: direct quotation, translation, paraphrase, scholarly explanation, practical reflection, or disputed (needs review). Never blend them misleadingly. Unverifiable means not ready.
## 3. Statuses
Verified against cited sources (ready for production) · Requires further religious research · Requires qualified scholarly review · Requires factual confirmation · Requires copyright or sharing permission · Ready for founder approval · Rejected.
## 4. Variety (no generic repetition)
- Do not default to 94:5-6, 2:286, 13:28, 2:153, 3:173 or the intentions hadith. No ayah or hadith twice within 90 days without a stated reason and a new angle. Check semantic repetition (themes), not only references. Keep an editorial history (`data/editorial-history.json`, `docs/EDITORIAL_AUDIT.md`, `npx tsx scripts/editorial-audit.ts`).
- Content pillars: Qur'an and tafsir, authentic Sunnah, seerah, stories of the prophets (no depiction, no invented detail), worship, character, relatable Muslim lifestyle, purpose and the Hereafter (no fearmongering), misconceptions, seasonal occasions.
## 5. Jumu'ah has its own strategy
Thursday evening and Friday content relates to Jumu'ah (preparation, ghusl, early arrival, khutbah etiquette, salawat, Friday du'a, Surah al-Kahf lessons). Verify every Friday practice and its grading; do not present a disputed practice as unanimous. Rotate topics: no two consecutive Fridays on the same angle. No unrelated verse labelled "Jumu'ah reminder".
## 6. Research before each weekly package
UK and global news, Muslim community topics, Islamic calendar (moon-dependent dates provisional), seasonal life, previous performance. Do not force a weak connection to events; no graphic material, unverified figures, monetised grief or product promotion beside tragedy. Do not claim access to analytics or accounts not provided.
## 7. Formats
A WhatsApp reminder · B premium artwork · C Qur'an and tafsir carousel · D Sunnah carousel · E scholar clip (only with sharing rights; native sharing or link by default) · F original animation · G lifestyle video · H storytelling (no depiction of prophets, no invented dialogue, music-free) · I community question (never a poll on fiqh) · J product content (transparent). Arabic is typeset from verified text, never image-generated.
## 8. Allocation (starting point)
30% Qur'an/tafsir/stories · 25% Sunnah/hadith · 20% lifestyle and character · 15% seerah and education · 5% community · 5% product. Product appears subtly, is never framed as a religious virtue, never sits beside sensitive matters or tragedy.
## 9. Weekly package (every Monday, UK time)
Seven daily WhatsApp slots with variety, 5 to 7 Instagram/TikTok opportunities, two educational carousels where suitable, scholar clips subject to rights, two or three video concepts, Friday content, one community or product opportunity, one evergreen backup per day. Each item carries the production-brief fields: ID, date, UK time, category, platform, format, title, relevance, hook, exact text, caption, Arabic, translation, reference, tafsir, source URLs, verification status, visual direction, CTA, hashtags, objective, permissions. Quality scoring with religious authenticity as pass/fail. Reactive content is proposed, never auto-published. Corrections are prepared if an error is found.
## 10. Delivery
Everything lives in Founder OS (`/admin/growth`), with a destination, status and next action. Claude implements and must not change verified religious text; changed wording returns to verification. Never claim content is uploaded, scheduled or published unless it was. Weekly learning report with each package. Visual identity: `docs/BRAND_HERITAGE.md` and the three colourways in `CLAUDE.md`.

## WhatsApp format (founder, 31 Dec 2026, permanent)
- One poster per WhatsApp post. Several images stack badly in the Channel and look unprofessional. Multi-image ideas become one Instagram carousel, or are split across days. `tests/whatsapp-format.test.ts` enforces it.
- Short captions: daily reminders and giveaway posts keep the body under about 450 characters, then a "Source" block. The English quote lives on the poster, not repeated in the caption.
- Qur'an posters carry the Arabic on the image where it fits, set in Amiri (it renders the annotation marks; the system Naskh font shows empty boxes), fetched from quran.com, with the key word in gold and bold (`scripts/render-join.cjs`, `feed-verse`).

## Carousel depth (founder, 31 Dec 2026, permanent)
- Education carousels are informative, not slogans: every practice slide shows the hadith or verse wording (fetched, never typed), the narrator, the exact source and one clear note (differences of opinion named, never hidden). The Friday ritual (`scripts/render-friday.cjs`) is the model; it writes `data/friday-ritual-sources.json`.
- Friday practices still to add once a grading source is available: the Friday-specific recitation of Surah al-Kahf (shown now with its Sahih Muslim 809 virtue; the Friday narration is outside Bukhari and Muslim and its grading is to be confirmed) and sending salawat on the Prophet (Abu Dawud 1047: graders differ, al-Albani Sahih, Zubair Ali Zai Da'if, so it needs scholarly review before use).
