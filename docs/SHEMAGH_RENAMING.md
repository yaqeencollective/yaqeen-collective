# Signature shemagh renaming (16 Dec 2026)

Six premium names applied to the six signature shemaghs. **Internal handles, variants, stock rows, reviews, prices and images were not touched.** SKUs: none exist yet (all null), so nothing to preserve there.

| New name | Colour | Arabic | Handle (unchanged) | Previous name |
|---|---|---|---|---|
| Al Sitr | Black | الستر | `al-mukallah-royal-black` | Al-Mukallah Edition, Royal Black |
| Al Safa | White | الصفاء | `ar-rawdah` | Ar-Rawdah Edition, Pristine White |
| Al Bahr | Navy | البحر | `al-qafsah` | Al-Qafsah Edition, Royal Navy |
| Al Zaytun | Emerald | الزيتون | `ath-thalib` | Ath-Thalib Edition, Deep Emerald |
| Al Fiddah | Grey | الفضة | `al-bahiyyah` | Al-Bahiyyah Edition, Grey |
| Al Raml | Cream Gold | الرمل | `as-sayyani` | As-Sayyani Edition, Cream Gold |

Mapping was confirmed against the live database titles, subtitles and descriptions and visually against each photograph before renaming.

## What changed
- **Live database:** `products.title` and `subtitle` for the six handles; the old title, subtitle, Arabic name and rename date are kept in `products.metadata.rename`. `product_images.alt` for their photographs now reads, for example, "Al Sitr Shemagh, Black" (audit rows `media.alt-rename`).
- **Repo:** `data/catalogue.json` (same fields plus `previousTitle`, `previousSubtitle`, `arabicName`), `data/redirects.json` (six alias redirects), `tests/shemagh-names.test.ts`.
- **Redirects:** `/products/al-sitr`, `/products/al-safa`, `/products/al-bahr`, `/products/al-zaytun`, `/products/al-fiddah`, `/products/al-raml` redirect (308) to the existing live handles. The old Shopify URLs keep redirecting as before. No slug was changed, so Google, backlinks and reviews are unaffected. If you want the new names in the URL itself later, that is a separate redirect-safe step.

## Rollback (one statement)
```sql
update products set title = metadata->'rename'->>'previousTitle', subtitle = metadata->'rename'->>'previousSubtitle'
where metadata ? 'rename';
```
Previous image alt text was "<previous name> – <previous colour name>" (for example "Al-Mukallah Edition – Royal Black"). Revert the repo commit for the catalogue and redirects.

## Founder decisions and actions
1. **The six hero photographs have the old names (and Arabic wordmarks) baked into the images.** They must be replaced with the new photography before launch (use `/admin/media`, Replace; see `docs/MEDIA.md`). Until then the pictures and titles disagree.
2. **Arabic names are stored but not shown.** The storefront is frozen, so displaying them is your design decision. Say if you want them on the product page; the data is ready.
3. **Is Ath-Thalib's photograph the colour you mean by "Emerald"?** It reads as a dark olive green. Confirm, or the colour label should change.
4. Body copy on the six product pages was left as written; read it once for any sentence that still refers to an "Edition" name.
