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

### Why there is no GitHub Actions backup (corrected 8 Dec 2026)
An earlier draft shipped a weekly GitHub Actions workflow whose artifact was "encrypted, private repository only". **The repository `yaqeencollective/yaqeen-collective` is public**, and artifacts and logs of a public repository's workflows can be downloaded by anyone who can see the repo. An encrypted file would still be exposed to offline guessing of the passphrase, and a mistake in a future edit could leak the database URL. The workflow has been **deleted**. Do not re-add it unless the repository is made private (and then keep the passphrase long). The backup runs from your own computer instead, where the credentials never touch GitHub.

### The shortest secure routine (about 10 minutes, once; then 2 minutes a week)
**1. Create a read-only backup role (one time).** Supabase → **SQL Editor**, paste, replace the password with a long random one you generate in your password manager (do not reuse your database password), and run:
```sql
create role backup_reader login password 'PASTE-A-LONG-RANDOM-PASSWORD';
grant pg_read_all_data to backup_reader;
```
This role can read the data but cannot change or delete anything, so a leaked copy of it cannot damage the shop. (It can still read customer data, so treat it like any password.)

**2. Get the connection string.** Supabase → **Connect** → **Session pooler**. It looks like `postgres://backup_reader.PROJECTREF:PASSWORD@aws-…pooler.supabase.com:5432/postgres` (the pooler wants the user as `backup_reader.<project ref>`). The direct host is IPv6 only and often fails from home networks.

**3. Run it on your computer** (Mac/Linux/WSL, needs `pg_dump` 17 and `openssl`; `brew install libpq` on a Mac):
```bash
SUPABASE_DB_URL='postgres://backup_reader.PROJECTREF:PASSWORD@…pooler…:5432/postgres' \
BACKUP_PASSPHRASE='a different long random passphrase' \
bash scripts/backup-db.sh ~/yaqeen-backups
```
Keep the connection string and passphrase only in your password manager (type or paste them into the terminal; do not save them in a file inside the repo, in `.env` files that get committed, or in chat). `.gitignore` already excludes `private-exports/` and `*.enc`; never commit a backup file anywhere.

**4. Where the encrypted file lives.** Your own computer plus one second copy you control (an external drive or your own cloud drive). Encrypted files are safe to store there; **the passphrase must be stored separately** from the file. Without the passphrase the backup cannot be opened.

**5. Retention.** Keep the last 8 weekly files and delete older ones by hand (each is a few megabytes at launch volumes). Take one extra backup before every database migration and before launch day. Free Supabase holds 500 MB of database, so even a year of weekly backups is small.

**6. Prove it works before launch (mandatory).** Create a second, empty, free Supabase project, run the commands from `bash scripts/backup-db.sh --restore-help` against it, then point a local copy of the app at it and run `npm run health`. Delete the test project afterwards. This has not been done against the real project: the build environment holds no database credentials, and the real run needs the role you create in step 1. **An untested backup is a hope, not a backup.**

**Rotate** the role's password if you ever paste it somewhere unsafe: `alter role backup_reader password 'NEW'`; remove the role completely with `drop role backup_reader` once Pro's daily backups replace this routine.

### Option B: by hand (same script, no role)
Use your normal database string only if you have not made the role; the read-only role above is safer.

### Restore (always into a NEW empty Supabase project, never over the live one)
`bash scripts/backup-db.sh --restore-help` prints the exact commands. Then point the app's Supabase environment variables at the new project and run `npm run health`. **Do a test restore once before launch**; an untested backup is a hope, not a backup.
