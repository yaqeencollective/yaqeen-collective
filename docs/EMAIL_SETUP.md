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

## Activation guide: Anthropic and Gmail (19 Dec 2026)
Nothing here is sent, bought or switched on by itself. Values go into Vercel (Settings, Environment Variables), never into chat or GitHub. Mark each **Sensitive**; target **Preview**, branch `claude/youthful-edison-vkgmg0` (use Production only at cutover). Vercel page: https://vercel.com/yaqeen13/yaqeen-collective/settings/environment-variables

### A. Anthropic (first model call)
1. Sign in at https://console.anthropic.com with support@yaqeencollective.com (separate from claude.ai).
2. Billing: https://console.anthropic.com/settings/billing . Buy the approved one-off **$5** credit. Leave **auto-reload OFF**.
3. Limits: https://console.anthropic.com/settings/limits . Set a monthly spend limit of **$5** (second fence behind our own caps).
4. Key: https://console.anthropic.com/settings/keys , button **Create Key**, name `yaqeen-preview`. Copy it once.
5. Vercel variable name: **`ANTHROPIC_API_KEY`**. Redeploy the branch.
6. Then tell me "key added". I run, in order, through `generate()` on Haiku 5.5 (`claude-haiku-5-5`, verified against the provider's models page): one Content test, one B2B draft (Apex Forum), one supplier enquiry (Womanscarf), recording tokens and pence from `ai_usage`, and judging quality honestly. Our caps stay: £8 a month, £1 a day, £0.10 a run unless you change them in `/admin/agents`.

### B. Weekly Insights (no Anthropic needed)
Already switched on in the database (rules only, £0). It runs from the daily cron at `/api/cron/agents` once a deployment has **`CRON_SECRET`**. Generate one locally with `openssl rand -base64 32` and add it as `CRON_SECRET`. Until then it is on but not scheduled.

### C. Gmail for support@yaqeencollective.com (read and drafts only)
1. **Is it Google Workspace?** Open https://admin.google.com while signed in as support@. If it opens, it is Workspace. If it says you do not have access or asks you to sign up, the address is a normal Google account (or an alias on someone else's account). Tell me which.
2. Create the project: https://console.cloud.google.com/projectcreate . Name `yaqeen-gmail`. **Organisation:** pick your Workspace organisation if offered (needed for Internal).
3. Enable the API (only this one): https://console.cloud.google.com/apis/library/gmail.googleapis.com , button **Enable**.
4. Consent screen (Google Auth platform): https://console.cloud.google.com/auth/overview , **Get started**. App name `Yaqeen outreach`, user support email support@yaqeencollective.com, developer contact the same. **Audience:** **Internal** if step 1 showed Workspace and the project is under that organisation; otherwise **External**.
5. Data access (scopes): https://console.cloud.google.com/auth/scopes , **Add or remove scopes**, add exactly: `https://www.googleapis.com/auth/gmail.readonly` and `https://www.googleapis.com/auth/gmail.compose`. Nothing else. (`gmail.compose` technically also allows sending; the application blocks every send call in code, with tests.)
6. Client: https://console.cloud.google.com/auth/clients/create , type **Web application**, name `yaqeen-web`. **Authorised redirect URIs** (add all you will use):
   - `https://yaqeen-collective-git-claude-youthful-edison-vkgmg0-yaqeen13.vercel.app/api/outreach/gmail/callback`
   - `https://yaqeencollective.com/api/outreach/gmail/callback` (at cutover)
   - the Railway address plus `/api/outreach/gmail/callback` if you deploy there
   Copy the client ID and secret once.
7. Vercel variables: **`GOOGLE_OAUTH_CLIENT_ID`**, **`GOOGLE_OAUTH_CLIENT_SECRET`**, **`GMAIL_TOKEN_KEY`** (generate with `openssl rand -base64 32`; it encrypts the refresh token at rest), and `NEXT_PUBLIC_SITE_URL` must equal the address you use. Redeploy.
8. Audience notes (Google's rules as I understand them, please confirm in the console): **Internal** needs no verification and tokens do not expire after 7 days. **External** in **Testing** expires refresh tokens after 7 days, so publish to **In production**; an unverified app with restricted Gmail scopes shows a warning screen and is capped at 100 users, which is fine for one person (click Advanced, then continue). Public use would need Google's verification and a paid security assessment: not needed, not planned. Cost: £0.
9. Connect: sign in at `/admin/outreach`, Today tab, **Connect Gmail**, choose support@yaqeencollective.com and accept. The callback refuses any other account. Then **Sync replies now**.

### D. After connecting: drafts reach Gmail only when you press the button (added 20 Dec 2026)
Approving a draft records the decision and nothing else. On an approved draft, **Create Gmail draft (not sent)** places it in the Drafts folder of support@. The server refuses unless: the draft is approved, the approval record's hash matches the stored proposal, the text is unchanged since approval, the recipient (address or domain) is not on the do-not-contact list, and no draft was already made for that approval. You then open Gmail, read it, and send it yourself if you choose; the application has no send function, and every Gmail call other than reading and creating drafts is blocked in code. Tests: `tests/outreach-draft-release.test.ts`, `tests/outreach-gmail.test.ts`.

### E. Google's "AI-powered agent" OAuth option: what the official pages say (read 20 Dec 2026)
Sources read directly: Gmail API release notes (https://developers.google.com/workspace/gmail/release-notes, entry dated 12 October 2026) and "Configure the Gmail MCP server" (https://developers.google.com/workspace/gmail/api/guides/configure-mcp-server).
- **What is required:** OAuth 2.0 clients that call the **Gmail Model Context Protocol (MCP) server** must have **Use this client for an AI-powered agent** selected in Google Auth Platform > Clients. From 11 November 2026 Google Workspace MCP servers reject requests from clients not marked that way, and a client not marked by 12 November 2026 stays non-agentic and cannot call them.
- **Who is not affected:** the notes say "Apps and integrations that are not AI agents, like those that only call Google Workspace REST APIs, are not affected". If one client served both agent and non-agent features, Google says to create a separate client for the agent and mark only that one.
- **Yaqeen today:** the application calls the Gmail **REST** API only (`src/lib/outreach/gmail.ts`, read and create-draft calls, all others blocked), never the MCP server. So the current Internal web client does not need the checkbox and no second client is required. Do NOT tick it on this client.
- **If we ever use Gmail's MCP server** (for example to let an external agent tool read mail): create a SEPARATE OAuth client with the option ticked, with its own approval, and keep the existing client for the app. That would still be read and draft only; sending stays disabled.
- Not read or verified: Google's restricted-scope verification rules for External apps (not relevant while the app is Internal).
