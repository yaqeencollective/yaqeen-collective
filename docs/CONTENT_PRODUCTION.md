# Low-cost content production (evaluated 8 Dec 2026)

Goal: premium, realistic Instagram and TikTok content without buying a video-generation subscription. Video-generation spend stays at **£0** until separately approved.

## What was built and looked at (not just planned)
| Piece | Where | Cost | Honest result |
|---|---|---|---|
| Content Agent: 7-day plan, 3 video concepts, 3 carousel concepts, hooks, captions, education, audiences, objectives, assets | `src/lib/agents/content-pack.ts`, workflow `content:weekly_content_plan` | a few pence a run with Haiku 5.5 | Built and tested with a mocked provider on a real local Postgres. **Not yet run with a real model** (no key) |
| Carousel renderer: approved concept to 1080x1350 PNG slides from our own templates | `scripts/render-carousel.mjs` | £0, uses the Playwright already in the repo | **Rendered and inspected.** Type-led slides (cover, statement, close) look premium: black, Inter, hairline gold rule, Arabic mark. Product-photo slides are only as good as the photo |
| Reel from existing footage, Inter type, fades | `scripts/render-reel.sh` | £0, ffmpeg | **Rendered and inspected: not premium.** The site's hero loop is 16:9 1080p; set in a 9:16 frame it leaves large black areas and reads as a template. Enlarging it to fill the frame would upscale about 1.8x and look soft. Do not publish this layout |

Both scripts refuse text with a price, an exclamation mark, an emoji or a dash, and refuse any photograph that is not a genuine file in `public/media/products`. The carousel renderer also refuses to crop a "framed" poster photograph (one with lettering baked in) as a full-bleed cover: the first attempt cropped the baked-in title, and the guard now prevents that.

## Findings that matter
1. **Genuine vertical footage is the real constraint, not software.** Existing catalogue photos are 1206 px squares, several with branded lettering baked in; existing video is horizontal 1080p. Premium 9:16 reels need clips filmed vertically (a recent phone is enough, free): the product on a person, hands folding a shemagh, fabric close-ups, the walk. Authorised creator clips can supply the same.
2. **Templates are good for what they are good at:** educational carousels, statements, size and styling guides, "what to look for" series, Ramadan preparation checklists. Those are text-led and need no new photography.
3. **Compositing and captions** (animated captions, transitions, voiceover) can be done with ffmpeg or a free phone editor on genuine clips. Remotion would give nicer motion graphics, but its free licence covers individuals and companies of up to three people; confirm the licence for the installed version before adopting it. It is not needed yet, so it was not added.
4. **Paid video or image generation is not justified now.** It would not produce genuine product footage (the product must look exactly like the real garment, and invented product imagery is prohibited), usage rights and per-asset cost are unverified, and the missing ingredient is real footage, not generation. Revisit only with: sample quality on our actual product, cost per usable asset, monthly volume, commercial rights in writing, integration effort, and the advantage over filming. Until then £0.

## Workflow
1. Content Agent proposes a pack (approval centre, nothing posted).
2. You approve concepts; carousel concepts are rendered with `node scripts/render-carousel.mjs --spec <file> --out <dir>` (a spec is the approved slides, one `photo` per product slide).
3. Video concepts become a short shot list for you or an authorised creator to film vertically; edit on the phone or with ffmpeg.
4. You post by hand until a social integration proves worth it (`data/services.json`: Instagram and TikTok deferred).
5. Cost per approved output is measured in the Agents screen under "Value for money".

## Next improvements (only if the first pack proves valuable)
A reel template that uses true vertical clips with animated captions; a carousel spec generator that turns an approved concept into the JSON automatically (deterministic, no AI cost); a licence check for any motion library.


## Genuine footage and the content library (8 Dec 2026)
Vertical product footage, photographs, packaging and demonstration clips, and authorised creator content are uploaded, rights-checked and approved in **Dashboard → Content library**. The Content agent reuses only approved, rights-cleared assets and must say what still needs filming. See `docs/CONTENT_LIBRARY.md`.


## Update 11 Dec 2026 (Part 2A)
New free local tools: `scripts/render-deck.mjs` (carousel PNGs in Inter at Instagram portrait, square or TikTok photo size, plus a ZIP; seven templates; own catalogue photographs only) and `scripts/render-video.mjs` (1080x1920 H.264 motion slideshow with captions; silent; a slideshow, not cinematic video). `scripts/render-carousel.mjs` (Playwright) is unchanged. See `docs/ACQUISITION_ENGINE.md` and `docs/SOCIAL_INTEGRATIONS.md`.
