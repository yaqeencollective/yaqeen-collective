# Content library: your genuine footage, reused by the Content agent

Built 8 Dec 2026. Migration `019_content_library.sql` is **applied live** (additive: one table, one private bucket). Screen: **Dashboard → Content library** (`/admin/content-library`, founder sign-in required).

## Why it exists
The 16:9 hero loop cannot make premium vertical video (`docs/CONTENT_PRODUCTION.md`). Genuine vertical footage and photographs can. The library is where that material lives, with the product it shows and how we have the right to use it, so the Content agent can plan videos and carousels around real assets instead of inventing them. No video-generation service is bought and no generic slideshow is produced.

## What you can store
Vertical product video, lifestyle video, packaging video, product demonstrations, product photographs, lifestyle photographs, and authorised creator content. Each has a title, optional product link, tags, and a **rights decision**: our own footage, licensed to us, or creator permission on record. Creator content also needs the creator's handle.

## How it works (and what is enforced)
1. **Upload.** You choose the file in the browser. It goes straight to a **private** storage bucket through a single-use upload slot (a serverless route cannot carry a video). The server then reads the **first bytes of the file** to confirm what it really is (MP4, MOV, WebM, JPEG, PNG or WebP), whatever it is called. Scripts, archives and executables are rejected, and a file that does not match the type you chose is rejected.
2. **Approve.** New uploads are `pending`. You approve each one, and the database refuses approval until a rights decision is recorded; creator content needs `creator permission` and a handle. Approval stamps who and when in the audit log.
3. **Retire, never delete.** Retire hides an asset from the agent. The file stays in storage, so nothing is lost by a misclick. Removing files is done by hand in Supabase if ever needed.
4. **What the agent sees.** Only `approved` and rights-cleared assets, reduced to: a short code (`lib:3f2a9c1e`), type, orientation, length, product links, tags and title. **Never a file, a path or a link.** The list is passed as untrusted data like the catalogue.
5. **What the agent must do with it.** The pack rules now check (in code, not the prompt): an asset id must exist in the offered library; an asset linked to one product cannot be used for another (brand-wide footage can serve any product); video assets cannot be used in carousels or photo posts; every video concept must say in `footage_needed` what still has to be filmed (the horizontal hero is never counted as enough). Entries that break a rule are dropped individually, with the reason recorded.
6. **Honest empty state.** With an empty library the agent still plans, but each video concept lists the footage you need to film. The run records how many library assets were offered (`output.library`).

## Limits (Supabase Free)
- **50 MB per file**, enforced by the platform and by the bucket. Total storage 1 GB across all buckets. A 20-second vertical clip at 1080 by 1920 compresses to roughly 10 to 25 MB.
- Compress on your computer (free tool ffmpeg), keep the originals on your own drive:
  ```bash
  ffmpeg -i input.mov -vf scale=1080:-2 -c:v libx264 -crf 24 -preset slow -c:a aac -b:a 128k -movflags +faststart output.mp4
  ```
- If you outgrow 1 GB or 50 MB, the options are Supabase Pro (about $25 a month, and daily backups too) or keeping finished videos on a free social platform and the library only for short source clips. Do not buy anything without deciding it.

## Shoot list that unlocks the most (first 90 minutes of filming)
1. White thobe: walking, fabric close-up, hem and collar detail, folding (vertical, daylight).
2. Shemagh: draping and tying in three styles; close-up of the weave.
3. Kufi: on and off, side profile, texture.
4. Unboxing and packaging (what a gift looks like arriving).
5. Three lifestyle moments (walking to the masjid, before Jumu'ah, a family Eid morning) with no faces if you prefer.
Label each with its product so the agent can match it. Authorised creator material only with their written permission on record.

## Verification level
- **Unit:** 22 tests (`tests/content-library.test.ts`) cover byte-sniffing, upload and approval rules, what the agent may see, and the pack rules.
- **Real PostgreSQL:** `tests/pg/content-library.test.ts` (migration applied, row-level security as the real `anon`/`authenticated` roles, table constraints, loader). 136 of 136 database tests pass.
- **Live database:** migration applied; in a rolled-back transaction anonymous and non-admin sessions saw 0 rows and could not insert, the founder saw the row.
- **Not tested:** the browser upload itself (signed upload from the dashboard to the live bucket, the video preview) has not been exercised, because it needs your signed-in session. First real upload is the test: upload one small clip, confirm it shows `pending`, approve it, and check the preview plays.
