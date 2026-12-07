# Owner checklist: the only things left that need you (7 Dec 2026)

One list, in order. Everything not on it is built and verified, or waits on one of these. Never paste a password, key or token into chat. Tick as you go.

## A. Email and sign-in (about 20 minutes, unlocks the dashboard and every email)

- [x] **1. DNS records for Resend** at **GoDaddy** (confirmed authoritative; not Cloudflare, not Vercel). Step by step with links: `docs/EMAIL_SETUP.md` section 0. Add the four records in `docs/EMAIL_SETUP.md` section 1 (`resend._domainkey` TXT, `send` MX, `send` TXT, `rsend` CNAME) and the `_dmarc` TXT only if none exists. Do not edit anything else: root MX, root SPF and `google._domainkey` belong to Google Workspace. Screenshot the list before and after. **This is a DNS change, so it needs your go-ahead; nothing was changed.** Then tell Claude "records are in".
- [x] **1b. New Resend key for the shop:** the old one is revoked. Resend, API Keys, Create `shop-sending` (Sending access, this domain); paste it only into Vercel, `RESEND_API_KEY`.
- [x] **2. Resend API key for Supabase:** Resend, API Keys, Create, name `supabase-auth`, Sending access, domain `yaqeencollective.com`.
- [x] **3. Supabase SMTP:** Authentication, Emails, SMTP Settings: host `smtp.resend.com`, port `465`, username `resend`, password = the key from step 2, sender `support@yaqeencollective.com`, name `Yaqeen Collective`.
- [x] **4. Supabase URLs:** Authentication, URL Configuration: Site URL = the preview address; Redirect URLs add `<preview address>/**` (exact values in `docs/EMAIL_SETUP.md` section 4).
- [ ] **5. Sign in:** open `<preview>/admin`, enter `support@yaqeencollective.com`, click the link in the email. Tell Claude; it then checks the dashboard loads and a non-admin is refused.

- [ ] **1c. DMARC (optional, 2 minutes):** add the `_dmarc` TXT record at GoDaddy (value in `docs/EMAIL_SETUP.md` section 1).
- [ ] **5 (now).** The sign-in link was emailed to support@yaqeencollective.com at 21:49 on 7 Dec; open it (it opens the preview `/admin`). If it has expired, ask Claude for a new one.

## B. Shopify backup (before cancelling anything)

- [ ] **6. Second backup copy:** download Supabase, Storage, `private-exports` (all files), then on your computer run `bash scripts/backup-private-exports.sh` from a clone of the repo containing that folder. It fetches the 50 Shopify media files and makes one encrypted archive; keep two copies (not Git, not a shared drive). The Judge.me reviews file (31 of 32) lives only in the cloud session's private folder: ask Claude to upload it to the private bucket once you have signed in to /admin.
- [ ] **7. Manual exports** (the connector cannot read them): Shopify, Analytics, Reports, Finances (CSV for 2026); Finances, Payouts (all dates) and confirm the last payout reached the bank; Settings, Billing, Bills (download each PDF); Judge.me, Reviews, Export CSV (tell Claude, it imports the 32 genuine reviews); optional: Online Store, Themes, Download theme file; optional: Content, Files, download originals.

## C. Decisions only you can make

- [ ] **8. Stock:** open `/admin/inventory` on your phone, tab **Count stock**: type the real count and a SKU for each variant, Save all (or Export, fill the sheet, Import). Until a variant is counted it cannot be bought.
- [ ] **9. Shipping:** Shopify charges 4.99, free over 50 (policy text says 40), express 6.99, EU 16.99, rest of world 23.99. The site is now provisionally UK only, 3.95, free from 50, dispatch 1 to 3 working days (all still `approved: false`). Confirm real courier cost and approve in `/admin/settings`.
- [ ] **10. Returns and dispatch wording:** confirm 14 days from receipt, buyer pays return postage unless faulty, dispatch in 1 to 3 working days.
- [ ] **11. Policies:** see `docs/LAUNCH_SETTINGS.md` (returns wording conflicts with UK law in three places). Privacy policy: must name Supabase, Stripe and Resend as processors (not Shopify); give final text or approve the draft.
- [ ] **12. Production database:** approve creating a second Supabase project (free tier allows two; I have not created it because it can change your bill). Plan: `docs/PART4C_PREP.md` section 1.

## D. Approvals Claude is waiting for before it acts (none given yet)

- [ ] **13. Go-live steps, each separately:** live Stripe keys and live webhook; turning purchasing on per product; DNS cut-over of the site (`docs/DOMAIN_CUTOVER.md`); merging to `main`; cancelling Shopify (only after steps 6, 7 and a successful real order).

## E. Tidy-up in Vercel (2 minutes, optional)

- [ ] **14.** Settings, Environment Variables: delete the duplicate general-Preview copies of the Supabase secrets (branch-scoped copies are the live ones). The connector cannot delete variables.

- [ ] **15. Vercel plan:** the team is on the Hobby plan, which is non-commercial. Upgrade to Pro ($20/month) before taking real orders (needs your approval; nothing changed).
