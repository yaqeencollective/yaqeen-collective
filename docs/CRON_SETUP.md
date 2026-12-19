# Scheduler setup: CRON_SECRET (about 3 minutes)

The weekly insights agent (and every future scheduled agent) is woken by Vercel Cron calling `/api/cron/agents` once a day (`vercel.json`, 06:00 UTC; the Hobby plan allows one run a day). The route is **closed** until `CRON_SECRET` exists, rejects anything without the exact secret, and does nothing on preview deployments.

## 1. Generate the secret (on your own computer)
Mac or Linux terminal:
```bash
openssl rand -hex 32
```
(Windows PowerShell: `-join ((1..32) | % { '{0:x2}' -f (Get-Random -Max 256) })` is not cryptographically secure; use Git Bash or WSL and the command above, or a password manager's "64 character random" generator.) Copy the 64-character result. Do not paste it into chat, GitHub or a file in the repo.

## 2. Add it in Vercel
Vercel → project **yaqeen-collective** → Settings → Environment Variables → Add:
- **Name:** `CRON_SECRET` (exactly)
- **Value:** the 64 characters
- **Environments:** tick **Production only**. Leave Preview and Development unticked: preview deployments must never run scheduled work, and the route also skips preview by itself.
- Tick **Sensitive** if offered (hides the value afterwards).

## 3. Redeploy
Environment variables apply to **new** deployments only. Deployments → the latest **Production** deployment → ⋯ → Redeploy. (Production does not exist yet while the site is still on the preview/staging setup; do this step at go-live, then the first scheduled run happens at the next 06:00 UTC.) Vercel Cron only runs on production deployments.

## 4. Verify
Vercel attaches `Authorization: Bearer <CRON_SECRET>` itself to scheduled calls, so you never type the secret into a request. To check:
1. **Unauthorised is rejected** (safe, anyone can run it): `curl -i https://YOUR-DOMAIN/api/cron/agents` must answer **401** (secret set) or **503** (not set). It must never answer 200 with data.
2. **Authenticated works:** in Vercel → project → Settings → Cron Jobs → **Run** next to `/api/cron/agents`. Then Vercel → Logs → filter `/api/cron/agents`: expect status 200.
3. **Result:** `/admin/agents` → "Scheduled work and activity": the insights run appears with status, and the report appears under `/admin/insights` approvals. If the owner-email delivery is configured you receive one email per ISO week (duplicates are blocked by a dedupe key).
4. Only after step 3 shows a real run is scheduled execution "verified". Until then it is **unverified**.

## What the secret protects
Without it nobody can trigger agent runs. Compared in constant time; a wrong value gets a 401 with no detail; the secret is never logged or returned.

## Plan limits (verify before relying on them)
Vercel Hobby: cron once per day, and Hobby is for non-commercial use, so production for a real shop needs Vercel Pro (already a go-live gate in `docs/LAUNCH.md`). Pro allows more frequent crons. Re-check Vercel's current pricing page before upgrading; nothing is upgraded without your approval.

## Preview testing (optional)
Preview deployments skip the job. To test on a throwaway preview deliberately, set `CRON_ALLOW_PREVIEW=1` and a *different* `CRON_SECRET` on that preview only. Scheduled emails go only to the owner address, never to customers.


## Update 8 Dec 2026: which scheduler, and why only one
| Option | Cost | Frequency | Notes |
|---|---|---|---|
| **Supabase pg_cron + pg_net (recommended)** | £0 (available on the Free plan) | Any (we use daily 06:00 UTC) | Prepared in `supabase/scheduler/pg_cron_agents.sql` (not applied). Needs the live production URL and the same `CRON_SECRET` stored in Supabase Vault. A daily call also keeps a Free project from pausing for inactivity. Works whichever web host is used |
| Vercel Cron | Included with Pro; Hobby allows once a day and is non-commercial | Pro: down to every minute, 100 per project | Already configured in `vercel.json`. Simplest once on Pro; Vercel adds the Bearer header itself |
| GitHub Actions schedule | £0 | Best effort, can be delayed | A third option; not needed |
**Use exactly one.** The queue is idempotent per slot so two wake-ups cannot run an agent twice, but a second scheduler is wasted complexity. **Decision:** at launch (Vercel Pro) keep `vercel.json`; before launch, or if you move hosts, use the Supabase option. **Scheduled execution is not verified until a real scheduled run has succeeded** (see step 4 above); a manual "Run now" from `/admin/agents` is the safe first test and works on preview.
Preview and production stay separate: `CRON_SECRET` is set for Production only, the route skips preview deployments, and the Supabase job must point at the production domain only.
