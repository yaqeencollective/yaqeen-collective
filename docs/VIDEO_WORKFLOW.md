# Video workflow (Part 2A): honest formats, Higgsfield decision, reusable storyboards

Last updated 12 Dec 2026. Nothing has been generated and nothing has been bought. Paid generation stays disabled (£0).

## Three formats, named truthfully
| Format | What it is | Made how | Cost | How we describe it |
|---|---|---|---|---|
| **Real footage Reel** (the premium route) | Vertical footage the founder shoots, cut with captions and a hook. | Founder films; editing in a free editor or CapCut-class tool the founder already uses; captions from `on_screen_text`; export with the calendar pack. | £0 extra | "Our own footage." |
| **Photograph motion slideshow** (lightweight, optional) | A 1080x1920 H.264 video from approved product photographs: slow push-in, Inter captions, crossfades, intro and outro. | `scripts/render-video.mjs` (ffmpeg, local, offline). | £0 | "A motion slideshow." The sidecar JSON says so. **Never called cinematic.** |
| **Generated conceptual footage** (optional, controlled exception) | Environments, backgrounds, light. Never the product itself. | Higgsfield or similar, see below. | Unknown until the founder checks their own plan | Labelled as conceptual. Nothing generated is shown as the product (`docs/CREATIVE_VISION.md` section 3). |

## What a premium video needs (the brief)
Real vertical footage, lifestyle context, a quick hook, a simple story, a product demonstration or macro, optional creator footage (with recorded permission), animated captions, a voiceover only if the founder records or approves it, and clean transitions. The shot list below is the minimum to ask for.

## Reusable storyboard (one product, 20 to 30 seconds)
| Beat | Seconds | Shot to film | On-screen text | Needs |
|---|---|---|---|---|
| Hook | 0 to 2 | Close macro of the fabric or the object being unfolded | A plain question or promise taken from the product's own copy | Vertical, steady, good light |
| Context | 2 to 8 | The product in daily life (preparing for Jumu'ah, packing a bag) | One short line | A real setting, no stock |
| Detail | 8 to 16 | Two or three close details (stitching, drape, fastening) | Only facts already in the catalogue text | Macro lens or close phone |
| Wear or use | 16 to 24 | Walking, putting it on, using it | None or one line | Founder or a consenting person |
| Close | 24 to 30 | The product, calm, a line and the site name | The call to action from the calendar item | A clean last frame |
The Content Agent writes the beats into `shot_list` and any footage you still need into `missing_footage`; the item waits in `awaiting_assets` until it is filmed.

## Higgsfield: what is verified and what is not
Verified on 12 Dec 2026 from the connector attached to this workspace: it is **read-only** (lists models, shows credit balance, shows past generations). It cannot generate. Everything else about Higgsfield (current pricing, free-tier commercial rights, API availability, API terms) could not be read from its official pages from this environment, so it is **unverified** and must be checked by the founder on Higgsfield's own pages before any paid use.

### Manual generate-and-upload vs API
| | Manual generate in Higgsfield, upload to our library | API integration |
|---|---|---|
| Fixed cost | £0 beyond whatever plan the founder already holds | Unknown; may be a separate pay-per-generation balance (reported, unverified) |
| Build effort | None: the library already accepts uploads with rights recorded | An integration, key handling and a spending cap |
| Control | Founder reviews each result before it enters the library | Needs a human gate anyway |
| Rights | Recorded on upload (`rights`, plus the permissions in migration 023) | Same, plus terms of the API |
| Risk | Founder time | Spend we cannot cap from our side |
**Decision:** manual generate-and-upload. It costs nothing to build, keeps every output behind the founder's review, and the library already enforces rights and approval. Revisit the API only if the founder is generating weekly and has verified the API terms and price in writing. Nothing is purchased by us, ever, without a yes.

### Reusable prompt scaffold (conceptual environments only, never the product)
`[mood: calm, modest, premium] [setting: a quiet UK doorway at dawn / warm lamplight on a prayer rug area, no text, no people's faces, no logos] [camera: slow 5 second push-in, shallow depth of field, vertical 9:16] [palette: black, off-white, a hint of warm gold] [exclusions: no clothing, no products, no Arabic text, no brand marks]`
Use the output only as a background or transition; the product shown in a video must be our real footage or photographs.

## Where this sits in the dashboard
Calendar item (format reel) with `shot_list` and `missing_footage` → upload footage to the content library with rights recorded → Publishing and results (export caption, files and hashtags) → you post it and record the day → results are entered by hand.
