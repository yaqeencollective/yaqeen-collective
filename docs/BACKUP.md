# Backups and the free Supabase production project

Prepared 8 Dec 2026. Plan facts are from Supabase's documentation excerpts and pricing page through search results; re-read them before relying on them.

## Is a free Supabase production project appropriate for launch volume?
**Yes for a small shop, with a backup routine you run yourself, and with these limits understood.**
| Topic | Free plan | What it means for Yaqeen |
|---|---|---|
| Backups and recovery | **No automatic backups.** Pro adds daily backups kept 7 days (point-in-time recovery is a separate paid add-on) | A deleted row or a bad migration cannot be restored by Supabase. **You need the routine below before real orders** |
| Inactivity | Free projects **pause after 1 week of inactivity** (warned about a week ahead); paid projects never pause | A live shop plus the daily scheduler call keeps it active; still, never leave the project untouched for a week before launch |
| Database size | 500 MB per project | Orders, reviews and the agent ledger are tiny. Product photos are files in the repo, not the database. Hundreds of orders a month fit comfortably; watch `docs/OPERATIONS.md` health output |
| Storage | 1 GB | Keep raw video masters off the platform (they already are) |
| Reliability | No uptime commitment on Free; shared compute | Acceptable while orders are few; Stripe holds payment truth, and the webhook is retried by Stripe if the database is briefly unavailable |
| Security | RLS is on for every table; admin writes go through allow-listed server routes; the service-role key never reaches the browser. Advisor notes (8 Dec): `is_admin()` is callable by `anon` (it only reports the caller's own status) and leaked-password protection is off (a Pro feature) | Acceptable; revisit when passwords for customers exist |
| Upgrade trigger | | Move to Pro ($25) when any of these is true: you want daily backups handled for you, you pass roughly 400 MB, you need point-in-time recovery, or the shop's monthly revenue clearly outweighs the cost |

## The independent backup (free)
Script: `scripts/backup-db.sh`. It dumps the `public` schema (orders, stock, reviews, finance, agent ledger, settings), compresses it and encrypts it with AES-256 (`openssl`, PBKDF2) so a stolen file is useless without your passphrase. **Verified at local-database level on 8 Dec 2026**: dump, encrypt, decrypt, restore into a second database, row counts and sums identical; a wrong passphrase fails with "bad decrypt". It has **not** been run against the real Supabase project (no database password is held by the build environment).

Not included on purpose: `auth.users` (the founder signs in again and is re-added to `admins`) and uploaded Storage files (keep originals elsewhere; product photos are in the repo).

### Option A: automatic weekly, free (recommended)
GitHub Actions workflow `.github/workflows/db-backup.yml` (Sundays 03:30 UTC, artifact encrypted, kept 30 days, **private repository only**). It does nothing until you:
1. Supabase → **Connect** → copy the **Session pooler** connection string (works over IPv4; the direct host does not). Replace `[YOUR-PASSWORD]` with your database password.
2. GitHub repo → Settings → Secrets and variables → Actions → **Secrets**: add `SUPABASE_DB_URL` (that string) and `BACKUP_PASSPHRASE` (16+ random characters; also save it in your password manager, because **without it the backup cannot be opened**).
3. **Variables** tab: add `BACKUP_ENABLED` = `true`.
4. Actions → "Database backup" → **Run workflow** once and confirm it succeeds and an artifact appears.
Download an artifact monthly to your own storage (artifacts expire after 30 days).

### Option B: by hand
```bash
SUPABASE_DB_URL='postgres://…pooler…' BACKUP_PASSPHRASE='…' bash scripts/backup-db.sh ~/yaqeen-backups
```

### Restore (always into a NEW empty Supabase project, never over the live one)
`bash scripts/backup-db.sh --restore-help` prints the exact commands. Then point the app's Supabase environment variables at the new project and run `npm run health`. **Do a test restore once before launch**; an untested backup is a hope, not a backup.
