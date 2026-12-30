# Import Weekly Content (ChatGPT to Founder OS)

Where: Founder OS, `https://yaqeencollective.com/admin/growth`, tab **Content**, sub-tab **Import weekly content**. Takes under a minute: paste the package (or upload the file), press **Check package**, read the notes, press **Import**.

## What import does and never does
- Maps each item onto the existing content queue (same calendar, same Today and This Week views, same notifications). No second system.
- Keeps every religious field exactly as supplied: Arabic, translation, translator, reference, tafsir, grade, source links, claim types.
- Detects: duplicate ids, a same-date same-title duplicate, a reference used within the last 90 days, missing religious information, a Hasan or weak grade (flagged for separate review), invalid dates, times and platforms (these block the import).
- Re-importing the same id creates a new revision and keeps the old one. A caption-only change needs re-approval. A change to any religious field sends the item back to **verification** and clears its approval.
- Never approves, schedules as approved, or publishes anything. Missing religious information forces the item to "Requires further religious research".

## The four separate statuses (each item)
1. **Verification** (religious sources): pending, verified (you reviewed the sources), needs research, needs scholar review, needs factual confirmation, needs sharing permission, rejected. Only you mark "verified", and only when reference, source link, translator and claim types are present. AI checking is not scholar approval.
2. **Creative**: not started, in production, finished and checked. Artwork is produced by Claude in a work session from the brief on the item (graphic text, visual direction, production instructions); asset files are then attached to the item. This repo has no automatic image generator running on the website, and no paid generation is ever used without your approval.
3. **Approval**: pending, approved, changes requested (with a note), rejected. Approve is refused until verification (for religious items) and artwork are done.
4. **Publishing**: unpublished, published (with the post link), skipped.
An item shows as **ready** in Today and in the morning email only when all of the above are satisfied.

## Package format
JSON (`docs/samples/weekly-package-example.json`) or Markdown:

```
# Package: week-2027-01-11
weekStart: 2027-01-11
generatedBy: ChatGPT project

## ID: 2027-01-12-wa-quran-tafsir
date: 2027-01-12
time: 07:30
platform: whatsapp
title: Lessons about speech from Surah Al-Hujurat
whatsappMessage: |
  The complete message.
  Source
  Surah Al-Hujurat, Qur'an 49:11
  quran.com/49/11
reference: Qur'an 49:11
arabic: ...
translation: ...
translator: Sahih International
sources:
- https://quran.com/49/11
claimTypes:
- direct quotation
- translation
```
Fields: id, date (YYYY-MM-DD), time (UK), platform (whatsapp, instagram, tiktok, youtube, email), format, category, title, relevance, hook, graphicText, caption, whatsappMessage, reference, surahAr, arabic, translation, translator, tafsir {work, scholar, url, excerpt}, grade, grader, sources[], claimTypes[], verificationStatus, visualDirection, productionInstructions, productPlacement, cta, hashtags[], objective, permissions, dependencies, assets[]. Aliases such as `ukTime`, `ayah`, `english`, `urls` are accepted.

## Instruction to give the ChatGPT project
"Return the weekly package as one JSON document in the format of docs/samples/weekly-package-example.json. One object per post. Put Arabic, translation, translator, reference, tafsir, grade, source URLs and claim types in their own fields, never only inside the caption. Put the source block at the bottom of captions. Do not mark anything verified by a scholar."

## Phone and app
- Login: `https://yaqeencollective.com/admin` (sign in with the admin email; on a phone use the code sign-in, which works inside the installed app).
- Install: open `https://yaqeencollective.com/admin/growth` in Safari on iPhone, Share, Add to Home Screen (Chrome on Android: menu, Install app). Details in `docs/FOUNDER_APP.md`.
- Each item has Save image, Copy caption, View sources, Mark published, Reschedule, Approve, Request changes and Reject, with the recommended format (1080 x 1350 or 1080 x 1920) shown.
- Notifications use the existing infrastructure: one email when a package is imported (subject "Yaqeen — Your weekly content is ready") and one morning email (about 07:00 UK) listing what is approved and due today. If nothing is approved it says so plainly, and sends nothing when there is nothing at all.

## Honest status
Built and tested: parsing, validation, duplicate and 90-day detection, revisions, religious-change handling, the four statuses, approval gates, admin-only storage (real PostgreSQL tests). Not yet exercised: the screens while signed in as you, a real import from your phone, and email delivery. Outstanding: video generation, performance analytics from Instagram, TikTok or WhatsApp (no API access yet), scholar-clip research (done by the ChatGPT project, imported as items with sharing status).

## Artwork production (imported items to finished images)

The website does not generate images. A Claude work session does, and nothing it produces is approved or published automatically.

1. Ask Claude: "Produce this week's artwork." It exports imported items with creative status not done.
2. `node scripts/produce-artwork.cjs items.json out/` renders each item in the three colourways (black, ivory, charcoal), picks a composition by category, and writes `qc.json` (footer overlap, safe margin, minimum font size, exact-text presence), `contact-sheet.png` and `updates.sql`.
3. Inspect the contact sheet. Commit passing images to `public/media/editorial/<package>/`.
4. Apply `updates.sql` (UPDATE with WHERE only): sets the assets and creative status to in production. Mark creative done after visual QC in the Workflow panel.
5. Approval stays a separate founder step; Today shows an Artwork queue count until artwork is done.
