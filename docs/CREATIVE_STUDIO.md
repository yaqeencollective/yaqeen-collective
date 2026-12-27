# AI Creative Studio: assessment and pipeline (26 Dec 2026)

## What was verified in this environment
| Tool | Status | Evidence |
|---|---|---|
| FFmpeg 6.1 | Installed, working | Used for the pilot film audio and encoding |
| Remotion 4 | Installed in `studio/remotion` (separate from the website) and **rendered a 1080 x 1920 test video in 33 s on CPU** using the existing Chromium | `studio/remotion/src/index.jsx`; output verified H.264, 8 s |
| three.js scenes in headless Chromium | Working (software WebGL); the pilot film | `scripts/pilot-film/` |
| Blender | **Not installed.** Available through apt (free) but this environment is CPU-only (4 cores, no GPU), so Cycles renders would be slow and EEVEE needs a GPU. Use later for a few hero assets rendered once, on the founder's machine or approved cloud GPU. | package check |
| Runway (dev API) | Reachable and documented: usage-based credits (the page lists models from about $0.05 to $0.32 a second of video). **Not used: needs a paid API key and credits.** | dev.runwayml.com |
| ElevenLabs | Reachable: free API tier 10,000 characters, but voice-library voices cannot be used through the API on Free, and commercial use needs a paid plan (starter listed at $6 a month, first month $1; creator $22). **Not used.** | elevenlabs.io/pricing |
| Remotion licence for commercial use | **Unverified**: its licence page loads dynamically and the free-eligibility rules could not be read here. A person must confirm on remotion.dev (free licence for small companies exists per its navigation; paid tiers otherwise) before commercial content is published. | |
| Official Remotion and Runway Claude Code skills (`npx skills add ...`) | **Not installed**: third-party skill installation requires the vetting step in this repo first (`docs/THIRD_PARTY_SKILLS.md`). Next step is a read-only review of the packages. | |
| The three reference Shorts | **Not watched** (no video playback here). Verified by metadata only: (1) "Nobody tells you who planned your weekend" by Hollow's Bar; (2) "You've heard these words before Salah, but do you know their meaning?" by Haramain; (3) "Do you remember this voice? This is Sheik Muhammad Ayyub, and the story of his one wish" by Haramain. Structure, pacing, captions and sound design remain unanalysed. The founder can paste a description or key frames. | YouTube oEmbed |

## Architecture (reuses what exists, nothing added to the live site)
1. **Brief** (an idea in one sentence) is stored as a content item in the existing Content calendar and approval flow.
2. **Studio workspace** (`studio/remotion`, separate package, never deployed): Remotion compositions for typography, captions, scene timing, branded outro, with Inter and the Yaqeen mark.
3. **Visuals**: (a) real product photography (always for products); (b) original faceless 3D scenes rendered with three.js (free, CPU); (c) optional AI footage from Runway only with a founder-approved credit spend per clip; (d) Blender hero assets later.
4. **Audio**: FFmpeg for mixing; natural environmental sound design synthesised or licensed; narration by the founder's voice or an approved ElevenLabs paid voice (no real scholar or reciter voices, ever). No background music by default.
5. **Output**: MP4 1080 x 1920 plus thumbnail, caption, hashtags and a recommended slot, delivered to the approval queue (preview, download, approve, reject, request changes, mark published).
6. **Where it runs**: Vercel functions are the wrong place (time limits, no GPU). Rendering is run in this development environment, on the founder's computer, or on a small separate render host if volume justifies it; nothing here is scheduled to render automatically.
**Honest state:** the pilot film and the Remotion proof exist; the weekly production line, the approval queue UI for video files, narration, and AI footage are NOT built or connected. Five finished videos a week is not yet achievable without paid narration and clip generation; see the next decision.
## Recommended next decision (one approval)
Approve a small experiment budget outside the £300 stock budget, for example up to £25 in Runway credits and the cheapest ElevenLabs tier for one month, to produce ONE fully finished pilot (narration plus generated footage). Explained fully before any spend; recommended answer: yes, capped at £25 total, cancel after the month.
