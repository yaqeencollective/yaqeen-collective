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

Not included on purpose: `auth.users` and uploaded Storage files. **Do they need their own backup?** Short answer (9 Dec 2026):
- **Database records (orders, stock, reviews, finance, settings, agent ledger, content-library metadata, admins list): yes, this script.**
- **Authentication (`auth.users`): no separate backup needed.** Sign-in is magic-link only and there are no customer accounts yet. After a restore the founder signs in again (new user id) and you re-add them to `admins`: `insert into admins (user_id) values ('<new user id>')`. Revisit when customers get accounts.
- **Storage files: yes, separately, but only for what is irreplaceable.** Buckets: `content-library` (your original vertical footage: **the only copy that matters; keep the originals on your own computer and a second drive, never only in Supabase**), `media-originals` (private originals of uploaded product media: same rule), `private-exports` (generated exports: reproducible from the database, no backup), `product-images` and `site-media` (public copies of photographs that also live in the repo under `public/media/`: no backup needed). The database dump holds only the *metadata* (names, codes, rights, approvals), so a restore without the files shows assets that have no file; re-upload from your originals.
- **Private archives** (the Shopify export folder, `/private-exports/`): never in GitHub; keep two copies on your own drives, encrypted if they contain customer data.

### Why there is no GitHub Actions backup (corrected 8 Dec 2026)
An earlier draft shipped a weekly GitHub Actions workflow whose artifact was "encrypted, private repository only". **The repository `yaqeencollective/yaqeen-collective` was public when this was written (you have asked for it to be made private: `docs/SECURITY_REVIEW.md` section 3; keep the no-Actions rule anyway)**, and artifacts and logs of a public repository's workflows can be downloaded by anyone who can see the repo. An encrypted file would still be exposed to offline guessing of the passphrase, and a mistake in a future edit could leak the database URL. The workflow has been **deleted**. Do not re-add it unless the repository is made private (and then keep the passphrase long). The backup runs from your own computer instead, where the credentials never touch GitHub.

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

### Mac specifics, passphrase and two copies (the part people skip)
- **Tools:** `brew install libpq` then `echo 'export PATH="/opt/homebrew/opt/libpq/bin:$PATH"' >> ~/.zshrc` (Intel Macs: `/usr/local/opt/libpq/bin`) and open a new Terminal; check `pg_dump --version` says 17 or newer. macOS ships LibreSSL as `openssl`; the script uses `-pbkdf2 -iter 600000`, which current macOS supports, but **this has not been run on a Mac**. If the script complains, `brew install openssl@3` and put it first in `PATH`.
- **Get the script:** `git clone` the repository (works while you are signed in to GitHub, private or public) or download `scripts/backup-db.sh` from GitHub. Run it from a folder **outside** the repository, e.g. `~/yaqeen-backups`.
- **Passphrase:** generate it in your password manager (1Password, Bitwarden, iCloud Keychain), 24+ random characters, saved as an entry named "Yaqeen backup passphrase". Store a second copy of that entry as a printed or written note in a safe place at home: **if the passphrase is lost, every backup is unreadable and nobody (including Anthropic, Supabase or me) can recover them.** Never put it in the same place as the backup files, in chat, in the repository or in an email.
- **Two encrypted copies:** after each run, copy the `.sql.gz.enc` file to (1) an external drive or USB stick and (2) your own cloud drive (iCloud Drive or Google Drive). The files are AES-256 encrypted, so cloud storage is acceptable; they are not customer-readable without the passphrase. Never to GitHub.
- **Verify it contains the records (30 seconds, no database needed):**
```bash
export BACKUP_PASSPHRASE='…'   # paste, do not save in a file
openssl enc -d -aes-256-cbc -pbkdf2 -iter 600000 -in FILE.sql.gz.enc -pass env:BACKUP_PASSPHRASE | gunzip > /tmp/check.sql
for t in products orders order_items inventory_adjustments reviews expenses ai_approvals content_assets admins; do printf '%s: ' $t; awk -v t="\"public\".\"$t\"" 'index($0,"COPY "t" ")==1{f=1;next} f&&$0=="\\."{f=0} f{n++} END{print n+0}' /tmp/check.sql; done
rm /tmp/check.sql
```
Each line prints the number of rows the backup holds for that table; compare with the dashboard (products should match your catalogue; a table that is legitimately empty, such as orders before launch, prints 0). Table names follow the migrations; if one is reported missing, the name differs, not the backup. This verification command is untested on a real backup (the round trip was only tested on a local database, where `pg_dump` wrote the same `COPY` lines).
- **Restore test (mandatory once, before launch):** step 6 above, into a *new empty free Supabase project* that you delete afterwards (Supabase allows two free projects; do not buy another).

### Option B: by hand (same script, no role)
Use your normal database string only if you have not made the role; the read-only role above is safer.

### Restore (always into a NEW empty Supabase project, never over the live one)
`bash scripts/backup-db.sh --restore-help` prints the exact commands. Then point the app's Supabase environment variables at the new project and run `npm run health`. **Do a test restore once before launch**; an untested backup is a hope, not a backup.
