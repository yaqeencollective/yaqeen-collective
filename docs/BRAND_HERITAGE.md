# Yaqeen Refined Heritage: permanent creative direction (founder, 30 Dec 2026)

Black and white stay the core. Warm tones add depth. Never every page black; never the same arch everywhere.

## Palette (tokens in `src/app/globals.css`: `heritage-*`)
| Token | Hex | Use |
|---|---|---|
| obsidian | #0D0D0D | dark grounds, text on ivory |
| charcoal | #242320 | raised dark surfaces, panels |
| stone | #716759 | secondary text on ivory, quiet labels |
| ivory | #E7DDC8 | light sections, email grounds, ivory cards |
| gold | #AD945C | small labels and the Arabic mark only |

## Rules
- Type: Inter only (Amiri for verified Arabic, typeset never image-generated). Large headlines weight 500, tracking -0.05em, line-height 0.9 to 1.05. No `font-semibold` outside buttons.
- Sections alternate dark / ivory by purpose: hero and sign-up dark; explanatory lists ivory; giveaways cinematic with product; Ramadan warm stone and ivory; emails ivory and black; product pages neutral.
- Lists are ruled rows (hairline borders), not card grids. No decorative icons, no gradients except real light on a surface, minimal rounded containers (buttons and the arched window only).
- The Arabic mark appears once per view, as a signature.
- Imagery: authentic product photography only; otherwise typography and architecture. Arch is one composition among several (A arch, B editorial type, C atmosphere, D monochrome, E embroidery band, P product window).
- Religious text: verified source, reference shown discreetly, never used to pressure purchase.
- Render and inspect at 390px and 1440px before deploying.

## Applied so far
Community, WhatsApp, link-in-bio, giveaway and reminder artwork (`scripts/render-community-assets.cjs`). Next: homepage and collections, Ramadan/Eid, emails (`src/lib/email-design.ts`), OG images (`scripts/render-og.cjs`), partnerships.

## Founder correction (30 Dec 2026)
The main storefront (homepage, shop, collections, products, cart) stays black with white type. Ivory and stone are for community, WhatsApp, share previews, emails, giveaway and social artwork, and special campaign pages only. The ivory band on the homepage was removed at the founder's request.
