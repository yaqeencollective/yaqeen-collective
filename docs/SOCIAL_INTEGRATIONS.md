# Instagram, TikTok and video generation: what is known, what is not (11 Dec 2026)

**Source quality.** developers.facebook.com, developers.tiktok.com and higgsfield.ai could not be fetched from the cloud environment (DNS failure; the network allowlist blocks them, and I did not change it). Everything below comes from search-result snippets and is **unverified against the official pages**. Re-check before any build or purchase. Limits and terms change; every figure here carries the date it was checked.

## Current posture: manual export, no connection
Neither account is connected (`social_connections` rows are `not_connected`). The workflow is: approve an item, press Export (caption per platform with hashtag and length warnings, file list, disclosure reminder), post it by hand, then press "I posted it". The system never says "scheduled" or "published" without that record or a platform confirmation. This costs nothing and needs no review process.

## Instagram (Meta) content publishing (unverified)
- Needs a professional (business or creator) account and a Meta developer app. Permission names seen: `instagram_business_content_publish` (Instagram Login) or `instagram_content_publish` with `instagram_basic` and `pages_read_engagement` (Facebook Login).
- Using it on accounts beyond your own testers needs Advanced Access: App Review and business verification.
- Reported limit: about 100 API-published posts per rolling 24 hours (a carousel counts as one; older documentation said 50). A `content_publishing_limit` endpoint reports usage. An `is_ai_generated` parameter exists for labelling.
- Decision for the founder: building this is worth it only once manual posting is a real bottleneck (several posts a week for weeks). Until then the review process costs more time than it saves.

## TikTok Content Posting API (unverified)
- Posting through the API needs an app, the Content Posting product, and an **audit**. An unaudited client is reported to be limited to private visibility, with a small number of users per day, so it cannot publish public posts until audited. App approval for login is not the same as the posting audit.
- Reported daily per-creator posting cap around 15 (varies).
- Decision: same as Instagram; manual posting until volume justifies the review effort.

## Higgsfield (image and video generation)
- The connector attached here is **read-only**: it lists models and shows a free-credit balance (10 free credits seen). It cannot generate. Generating needs the full connector, which the founder must add; nothing has been generated and nothing will be without a yes.
- Pricing figures conflict across third-party sources; the free tier is reported to exclude commercial rights; subscription credits are reported not to work with the API (separate pay-per-generation balance). No official API or developer terms were retrievable. Treat all of this as unconfirmed.
- Paid generation stays **disabled (£0)**. Policy: `docs/CREATIVE_VISION.md` (generated environments only; real photography is the source of truth for products; nothing generated is shown as the product). Any pilot is at most four free credits and needs a founder yes.

## What we do instead for video (free)
`scripts/render-video.mjs` builds a 1080x1920 H.264 motion slideshow from approved photographs with ffmpeg (blurred-fit background, slow push-in, Inter captions, crossfades, intro and outro cards). It is silent and is **a motion slideshow, not cinematic video**; the sidecar JSON says so. Real vertical footage from the founder remains the route to premium Reels (`docs/CONTENT_PRODUCTION.md`). Usage: `node scripts/render-video.mjs docs/samples/video-al-mukallah.json out/al-mukallah.mp4` (ffmpeg with libx264 and drawtext required).
Carousels: `node --experimental-strip-types scripts/render-deck.mjs docs/samples/carousel-al-mukallah.json out/carousel` writes numbered PNGs and a ZIP (Instagram portrait 1080x1350, square 1080x1080, TikTok photo 1080x1920; Inter; seven templates; images only from our own catalogue photographs).

## Platform limits used by the export step
Caption 2,200 characters and five recommended hashtags for both platforms, last checked 2026-12-11 from search snippets only (`PLATFORM_LIMITS` in `src/lib/acquisition/content.ts`). They produce warnings, never silent truncation.

## Paid-partnership disclosure
Any gifted product that is posted, and any commission link, must be disclosed by the creator (platform paid-partnership label and a plain statement). Gifts are never conditional on posting. This is a reminder in the export pack and the outreach checker, not legal advice; confirm with current ASA/CMA guidance.
