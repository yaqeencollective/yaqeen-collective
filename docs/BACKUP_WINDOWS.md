# Back up the database on Windows (about 15 minutes, once)

You will not paste anything into the chat. The script asks for two secrets in a window; the text is hidden and stays on your computer. It only reads your database and cannot change it. **I have not been able to run this on Windows myself**, so if anything looks different, tell me what the window says (never the password or connection string).

## Step 1: install the one tool needed (pg_dump)
1. Go to https://www.postgresql.org/download/windows/ and click **Download the installer** (EDB). Download the latest version (17 or higher).
2. Open the downloaded file and click Next. On the "Select Components" screen **untick everything except "Command Line Tools"**. Keep clicking Next, then Finish. (Do not tick "Stack Builder".)

## Step 2: get the backup script
1. Go to https://github.com/yaqeencollective/yaqeen-collective/blob/claude/youthful-edison-vkgmg0/scripts/backup-db.ps1
2. Click the **Download raw file** icon (arrow pointing down, top right of the code box). Save it into your **Downloads** folder.
3. Right-click the file > **Properties** > tick **Unblock** at the bottom > OK.

## Step 3: get your connection string
1. Open Supabase, open the Yaqeen project, click **Connect** (top).
2. Choose **Session pooler**. Copy the string that starts `postgresql://`.
3. It contains `[YOUR-PASSWORD]`. Replace it, including the brackets, with your database password. If you do not know it: **Project Settings > Database > Reset database password**, choose a new one and keep it in a password manager. (Resetting does not affect the website: it uses different keys.)
4. Keep this copied text; do not paste it anywhere except the script window.

## Step 4: run it
1. Open your Downloads folder, right-click `backup-db.ps1` > **Run with PowerShell**. (If Windows says scripts are blocked: press the Start button, type PowerShell, open it, paste `Set-ExecutionPolicy -Scope Process Bypass`, Enter, then paste `& "$HOME\Downloads\backup-db.ps1"` and Enter.)
2. When asked for the connection string, right-click to paste (nothing appears; that is normal) and press Enter.
3. Invent a backup password of 16+ characters (for example four random words and numbers). Type it twice. **Store it in a password manager: without it the backup cannot be opened.**
4. Wait about a minute. A green message says **BACKUP SUCCEEDED AND VERIFIED** and shows the file in `Documents\yaqeen-backups`.
5. Copy that file to a second place (USB stick or a cloud drive). It is encrypted, so that is safe.
6. Tell me "backup done". Do not send me the file, password or connection string.

## How the backup is verified (nothing touches Production)
The script re-opens the file straight away with your password and checks that it is a real PostgreSQL dump with the main tables (orders, products, waitlist_entries, site_content, ai_agents) and a sensible size. To re-check a file later: `.\backup-db.ps1 -Check "C:\Users\YOU\Documents\yaqeen-backups\FILE.enc"`.

## Optional deeper test: restore into a throwaway database on your own PC
Only if you want proof that a restore works. Production is never involved, and the script refuses any database that is not on your own computer.
1. Re-run the Step 1 installer and this time also tick **PostgreSQL Server** (set a simple password for the local `postgres` user, keep port 5432).
2. In PowerShell: `& "C:\Program Files\PostgreSQL\17\bin\createdb.exe" -U postgres yaqeen_test` (enter that local password).
3. Run `.\backup-db.ps1 -Restore "C:\...\FILE.enc"`, give the backup password, then the address `postgresql://postgres:YOURLOCALPASSWORD@localhost:5432/yaqeen_test`.
4. "Restored into your local scratch database" means the backup works. You can uninstall PostgreSQL afterwards.

## What this backup does not contain
Sign-in accounts (you sign in again and I re-add you as admin) and uploaded files in Supabase Storage. Both are recreatable; keep original photos on your computer. This is the "public" schema: orders, stock, reviews, waiting list, settings, CRM and the agent ledger.

After you tell me it is done I will re-check main, apply migration 029 and push with a normal push, as you approved.
