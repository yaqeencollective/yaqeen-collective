# Email setup: Resend sending domain, Supabase sign-in mail, Google Workspace kept intact (6 Dec 2026)

**Status:** the Resend sending domain `yaqeencollective.com` (region eu-west-1, London-nearest) is created and **not verified**, because the DNS records below are not in place yet (DNS is changed only with the owner's approval). Until it verifies, Resend rejects every send; the shop records `failed` in the outbox and carries on. No customer was emailed.

## 0. Where your DNS lives (checked 7 Dec 2026) and key status

- **Authoritative DNS is GoDaddy** (nameservers `ns13.domaincontrol.com` and `ns14.domaincontrol.com`). The domain is **not** on Cloudflare or Vercel DNS, and no connector can edit GoDaddy, so the records are added by hand. Nameservers are not touched.
- The apex `A` record points at Shopify (`23.227.38.32`). **Leave it alone** until the site cut-over (`docs/DOMAIN_CUTOVER.md`).
- **Resend key:** the key that was pasted into chat earlier is **revoked** in Resend. The Vercel variable `RESEND_API_KEY` still holds that dead key, so no email can send yet (the app records the failure and carries on). Claude cannot mint a replacement without printing it in chat, so you create it: Resend, API Keys, Create, name `shop-sending`, **Sending access**, domain `yaqeencollective.com`; then Vercel, Project, Settings, Environment Variables, edit `RESEND_API_KEY` (Preview, branch `claude/youthful-edison-vkgmg0`), paste, save (mark it Sensitive). Never paste it into chat.

### GoDaddy, step by step (about 10 minutes)
1. Open https://dcc.godaddy.com/control/portfolio and choose **yaqeencollective.com**, then **DNS** (https://dcc.godaddy.com/control/dnsmanagement).
2. Take a screenshot of the whole record list (your rollback).
3. **Add** each record below with the **Add New Record** button. GoDaddy wants the *host* only (`send`, not `send.yaqeencollective.com`). TTL: leave the default (1 hour).
4. Do not edit or delete any existing record (root MX, root SPF, `google._domainkey`, `www`, the `A` record).
5. Tell Claude "records are in". Claude then verifies the domain with Resend and sends one test message to support@yaqeencollective.com only.

## 1. DNS records to add (all at names Google Workspace does not use)

| # | Type | Name (host) | Value | Priority |
|---|---|---|---|---|
| 1 | TXT | `resend._domainkey` | `p=MIGfMA0GCSqGSIb3DQEBAQUAA4GNADCBiQKBgQDFaqZ+9VSHUjha1uGJ38PO5U642m2QZsQxZFrBZ8JRfJL0YKUpKTCH4aAamYC6a25shMinZm/AQh/g+ao1uLJlG5yoIvDwhgBrexj7pYY+SSkqPU17J5haGYngpPt1YT+zcSVZubHK2LCoIX2rS1RNwSvQlVAn9ULtIOyCtDfHTwIDAQAB` | |
| 2 | MX | `send` | `feedback-smtp.eu-west-1.amazonses.com` | 10 |
| 3 | TXT | `send` | `v=spf1 include:amazonses.com ~all` | |
| 4 | CNAME | `rsend` | `send.forge.rmta.net` | |
| 5 | TXT | `_dmarc` | `v=DMARC1; p=none; rua=mailto:support@yaqeencollective.com` | only if no `_dmarc` record exists |

Rules (these protect existing Google Workspace mail):
- Add records only. **Do not edit or delete** the root `MX` records (Google), the root `TXT` SPF (`v=spf1 include:_spf.google.com ...`), or `google._domainkey`.
- Records 2 and 3 are on the `send` sub-domain, so there is no second SPF record on the root. Never create a second root SPF.
- Record 5: look for an existing `_dmarc` TXT first. If one exists, leave it. `p=none` only monitors; do not move to `quarantine` or `reject` until reports have been reviewed for a few weeks.
- Keep proxy/CDN off (DNS only) for all of them. Many registrars want the host name without the domain (`send`, not `send.yaqeencollective.com`).
- Screenshot the full DNS list before and after (rollback).

## 2. Verify (Claude does this once you say the records are in)
Claude calls Resend's verify and checks status. Then: one test message from `support@yaqeencollective.com` to the support mailbox itself, check "Show original" for SPF, DKIM and DMARC = PASS, then the shop flows (order confirmation, waiting list, contact). Claude does not claim email works before that passes.

## 3. Shop configuration (already set, branch-scoped on the preview)
`RESEND_API_KEY` (sensitive, sending-only, restricted to this domain) and `EMAIL_FROM=Yaqeen Collective <support@yaqeencollective.com>`. Replies go to the same shared address. Production gets its own key later (`docs/PART4C_PREP.md`).

## 4. Supabase sign-in email (so the founder magic link arrives)
Supabase's built-in mailer only sends to project team members and is rate-limited. Use Resend SMTP. No connector can set this; it is the founder's three minutes in the dashboards:
1. **Resend, API Keys, Create:** name `supabase-auth`, permission **Sending access**, domain `yaqeencollective.com`. Copy the key once. Do not paste it into chat.
2. **Supabase, Authentication, Emails, SMTP Settings** (project `pfeabqpmnkjlfrkwynpc`): enable custom SMTP. Host `smtp.resend.com`, port `465`, username `resend`, password = the key from step 1. Sender email `support@yaqeencollective.com`, sender name `Yaqeen Collective`. Save.
3. **Supabase, Authentication, URL Configuration:** Site URL = `https://yaqeen-collective-git-claude-youthful-edison-vkgmg0-yaqeen13.vercel.app`; Redirect URLs add `https://yaqeen-collective-git-claude-youthful-edison-vkgmg0-yaqeen13.vercel.app/**`. At the domain cut-over change the Site URL to `https://yaqeencollective.com` and add `https://yaqeencollective.com/**`.
4. The magic link only sends after the Resend domain is verified (step 2 above).

## 5. What the app does when email fails
Every email is first written to `email_outbox` (`queued`), then sent; the result is stored as `sent`, `failed` (with the provider's message, truncated) or `skipped` (no provider configured). A failed email never fails a sign-up, order or enquiry. The admin dashboard's outbox and `npm run health` surface failed or stale queued emails. Order confirmations carry a dedupe key, so a Stripe retry cannot send two.
