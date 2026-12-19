# Recovery, monitoring and spending limits (18 Dec 2026)

For the Railway plus Supabase Free launch (`docs/HOSTING_DECISION.md`). Written so one person with a day job can act in minutes. Nothing here needs a purchase.

## If the website is down
1. Open `https://<site>/api/health`. Returns `{"ok":true}`? The web server is fine: go to "Supabase not answering".
2. Not answering: Railway dashboard, the service, **Deployments**. Last deploy failed: press **Redeploy** on the previous good one (Rollback). Crashed or out of memory: check **Logs**, redeploy; raise memory only if logs say out-of-memory (our server used about 212 MB).
3. Railway itself is down (check its status page): switch on the contingency page by setting `launch.mode` to `"enquiries"` in `data/site.json`, which keeps customers able to enquire (`docs/LAUNCH_AUDIT.md`). DNS rollback is in `docs/DOMAIN_CUTOVER.md` (TTL is pre-lowered to 300 s).
4. Tell customers who paid but did not get an email: orders are in Stripe and, after recovery, `/admin/orders`. **Stripe retries failed webhooks for days**, so paid orders appear on their own once the site is back; check Stripe Dashboard, Developers, Webhooks, for failed deliveries and press Resend if any remain.

## Supabase not answering (paused or unreachable)
Symptoms: checkout says an item is unavailable, shop shows an error, `npm run health` reports the database. 
1. Supabase dashboard, the project: if it shows **Paused**, press **Restore project** (takes a few minutes; data is kept). If it shows healthy but queries fail, wait 2 minutes and retry, then open a Supabase support ticket.
2. Ask me to run the restore tool and a health check if you are not at a computer.
3. Never create a fake "activity" job to avoid pausing. Real orders, the daily scheduled agents call and your own use keep the project active; a quiet pre-launch week is the only normal cause. Launch, then it stays busy.
4. If the project is lost: restore the newest backup into a NEW Supabase project: `bash scripts/backup-db.sh --restore-help`, repoint the three Supabase variables on Railway, re-add yourself to `admins` and run `npm run health`. Orders placed after the backup are not in it: reconcile them by hand from the Stripe Dashboard payments list (there is no automatic import).
5. After any outage during trading, treat it as a **trigger to upgrade to Supabase Pro** (`docs/HOSTING_DECISION.md`).

## Backups (encrypted, tested)
- `scripts/backup-db.sh`: dumps the `public` schema, gzip, AES-256 with a passphrase you keep in a password manager, optional upload to an S3-compatible bucket (Cloudflare R2 free tier: 10 GB). Never stored in the public repo.
- **Prove a backup restores:** `VERIFY_DB_URL=<empty scratch db> BACKUP_PASSPHRASE=... SUPABASE_DB_URL=... bash scripts/backup-db.sh --verify FILE`. It restores into the scratch database and compares every table's row count with the source (exit 3 if different, 1 if the passphrase or file is wrong).
- **Verified on 18 Dec 2026, local PostgreSQL 16:** dump, encrypt, upload (signed request, hash matched, bytes identical), restore into a second database, row counts equal; a non-empty target was refused; a wrong passphrase failed; a changed source was reported. **Not yet verified against the live Supabase project** (needs your session-pooler connection string and passphrase) **or a real bucket**: do one full run once and record it here.
- Cadence: weekly by hand today (2 minutes), daily automatically once the second Railway cron service from `ops/backup/Dockerfile` exists (unverified image). Keep the last 4 weekly and 7 daily files; set a lifecycle rule on the bucket.
- Storage files (private originals): keep your own copies of anything irreplaceable (`docs/BACKUP.md`).

## Monitoring and alerts (all free)
| What | How | Status |
|---|---|---|
| Site up | A free uptime monitor (for example UptimeRobot or Better Stack free plans) on `https://<site>/api/health`, 5-minute check, email alert to you | **You set up** (needs an account); the route exists and is tested |
| Database up | `npm run health` and the admin Overview health panel; Stripe also reports failed webhooks by email | Built; manual |
| Payments | Stripe Dashboard emails for failed payments and failed webhook deliveries (Settings, Notifications) | **You enable** |
| Email | Resend dashboard shows bounces and complaints; keep volume under the free 3,000 a month | Built; manual |
| Errors | Railway Logs; the app writes order and webhook errors to the database error log | Built |
| After each deploy | `node scripts/check-deployment.mjs https://<site> --production` (19 checks, read-only) | **Built and tested locally** (17/19 pass offline; the two failures are the missing Supabase and Stripe variables, which is exactly what it exists to catch) |

## Spending limits and caps
| Where | Setting | Status |
|---|---|---|
| Railway | Workspace usage limit and email alert at about $8 (Settings, Usage). Hobby bills usage over $5 only | **You set** (dashboard; not available to me) |
| Supabase Free | No overage billing exists on Free; it stops or pauses instead | Nothing to set |
| Stripe, Resend | Per-use / free; no card on Resend free | Nothing to set |
| AI | £8 global monthly, £1 daily, £4 Anthropic, Content £3 / £0.50 / £0.20 per run, all agents paused | In place; caps never raised |
| Vercel | Stays on Hobby for previews only (non-commercial); no billing | Nothing to set |
