# Yaqeen as a media-led Islamic lifestyle brand: storytelling system (founder brief, 22 Dec 2026)

**Goal order:** engagement, brand recognition, website traffic, actual sales. Products appear as the natural answer to a problem or part of a lifestyle scene, never as a hard sell. Original work only: the reference the founder named (a HollowsBar short) could not be viewed from this environment, and no asset, script, voice, character or edit is copied. We borrow only general principles that no one owns: a hook in the first two seconds, one curiosity gap per film, fast but clear pacing, a payoff.

## House style (to be approved once, then reused)
- **Format:** vertical 9:16, 20 to 45 seconds, one idea. Original faceless characters (silhouette or abstract figures), realistic 3D-style environments and lighting (the existing creative exception in `docs/CREATIVE_VISION.md` allows generated conceptual scenes; real photography stays the source of truth for the product, and nothing generated is shown as the product).
- **Look:** black and white identity, bold minimal typography (Inter, existing scale), one accent (gold only as a whisper), sophisticated match-cut transitions, restrained sound design, calm engaging narration.
- **Structure:** 0 to 2 s the hook (a question or visual contradiction); 2 to 12 s the problem; 12 to 30 s the discovery with the product used naturally; last 3 s a quiet line and the site.
- **Rules:** no invented stats, reviews, prices, delivery times or religious rulings; any religious statement has a named verified source and the founder's approval (`docs/CONTENT_LIBRARY.md`); disclose gifted or affiliate items; music and voice rights recorded; every concept has one objective.

## First ten original concepts (titles and hooks only; scripts are written when the style is approved)
| # | Hook (first 2 seconds) | Idea | Product, naturally | Objective |
|---|---|---|---|---|
| 1 | "Where do you pray when there is no prayer room?" | A day of meetings and travel; the solution lives in a coat pocket | On-the-Go Kit | Sales, shares |
| 2 | "Why is this scarf one of the oldest designs still worn?" | Origin of the shemagh pattern and weave (verified sources only) | Shemagh | Education, traffic |
| 3 | "The fabric that keeps desert and winter out" | Why heavyweight djellabas exist: climate and craft | Moroccan djellaba | Sales |
| 4 | "What to give someone who has everything, and needs nothing?" | A thoughtful Eid gift from first principles | Gift box builder | Sales, B2B gifting |
| 5 | "The cap that fits any head, why?" | How a banded kufi is made | Masri kufi | Education, sales |
| 6 | "Three mistakes when buying a thobe online" | Fit, fabric and length explained | Saudi thobe | Sales |
| 7 | "How long does Ramadan really change a habit?" | Ramadan routine film with a practical kit (no health claims) | Kit, tasbih | Engagement |
| 8 | "One question we asked a hafidh" | Short interview-style story with consent | Graduation keepsake idea | B2B, partnerships |
| 9 | "Packing a gift in 20 seconds" | Calm packing film for a box | Gift box | Trust, shares |
| 10 | "Win this, every month" | The Yaqeen Gift announcement (when lawful) | Prize of the month | Email list |

## Production route and cost
Existing tools in the repo (carousel and reel renderers, content approval flow, content library) produce the work at no extra cost; AI narration, stock music and generated 3D scenes need a vetted free or already-owned route first. **Paid generation (Higgsfield or any other) stays off** until the founder approves a specific spend (`docs/MASTER_ROADMAP.md`, Phase 1D); the Higgsfield connector here is read-only. A first pilot is ONE film (concept 1) made with free tools, reviewed by the founder, before any series.

## January photography
Plan a no-cost session with the product in hand (kit, djellaba sample, shemagh colours, kufis, gift box) following `docs/PHOTOGRAPHY_BRIEF.md`; shot list is the product pages that lack photography, plus lifestyle scenes for concepts 1, 3 and 4. Any paid photographer is outside the £300 budget and needs separate approval.

## Founder input needed
One decision: approve the house style and concept 1 as the pilot, or describe in a line or two the pace and tone you want changed.

## Pilot film preview (made 22 Dec 2026)
`scripts/pilot-film/` renders a 28.5 second 1080 by 1920 preview of concept 1 with free tools only (three.js scene in headless Chromium with software WebGL, Inter type, ffmpeg; no paid generation, no upload): `FILM_NODE_ROOT=<dir with node_modules/three> node scripts/pilot-film/render.cjs <frames> 30`, then ffmpeg. The founder's brief is applied (two-second hook, original faceless character, realistic 3D lit scenes with reflections, bold minimal type, whip transitions, sound design). **Honest level:** a motion and structure preview. The kit is a concept render of a product that does not exist yet (the film says so on screen and is never to be posted as the product), the figure and kit models are simple, there is no spoken narration (no free voice route was available; on-screen narration carries the story and a human or approved voice-over is the next step), and the sound is synthesised ambience and effects. A production version needs the real samples photographed or scanned, better models and an approved voice, but the pacing, hook and typography can be judged now.
