# Photography brief (for the next shoot)

Why: every product has one supplied square campaign poster (frame, logo and calligraphy baked in, about 1200px). Posters are beautiful as brand pieces but hide the garment: weave, drape, collar, embroidery. The site is built to improve automatically as role-tagged photographs are added (front, back, detail, worn, flat, film); nothing in code needs to change.

## Shot list per hero product (thobes, shemaghs, kufis, prayer mat)
| Role | What | Spec |
|---|---|---|
| `front` | Whole product, clean, no text or frame, flat even light | 4:5, min 2000px wide, neutral ground (black or off-white, consistent) |
| `worn` | On a model, three-quarter and full length, natural movement | 4:5, 2000px wide, same light across the range |
| `back` | Back view or reverse | as `front` |
| `detail` | Close-ups: collar, buttons, embroidery, weave, stitching | 1:1 or 4:5, 2000px wide, macro-sharp |
| `flat` | Folded or laid flat, packaging if relevant | 4:5 |
| `film` | 6 to 12 s loop: drape, walking, fabric movement | 1080p minimum, 4:5 and 9:16, no audio needed |

## Rules
- Plain, consistent grounds across a collection; one light direction; no baked-in text, logos, borders or prices (the site adds its own).
- One colourway per set of angles; variants (colour, size) get their own `front` image so the swatch can swap the picture.
- Keep the existing posters as `front` with `framed: true` until replaced; they are shown whole, never cropped.
- Shoot a hero image for the home page collections: one clear piece per collection in the same style.
- Model: modest styling, consistent with the brand voice; no stock or invented imagery.
- Deliver originals (not screenshots); name files `product-handle_role_n.jpg`.

## Upload
Via the future founder dashboard (role, focal point, fit); until then add entries to `data/catalogue.json` (`images[]` objects) or `product_images` rows in Supabase (`006_image_roles.sql`).
