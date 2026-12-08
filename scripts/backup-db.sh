#!/usr/bin/env bash
# Independent, encrypted backup of the Supabase database (data and schema) for the Free plan, which has no automatic backups.
# Run from your own computer, never from GitHub Actions (the repository is public). Needs: pg_dump 15+ (matching the server major), openssl, and two secrets in the environment (never on the command line, never in git):
#   SUPABASE_DB_URL        the *Session pooler* connection string from Supabase > Connect (IPv4 compatible; the direct host is IPv6 only)
#   BACKUP_PASSPHRASE      a long random passphrase you keep in a password manager (without it the backup cannot be opened)
# Usage: bash scripts/backup-db.sh [output-dir]      Output: yaqeen-YYYYMMDD-HHMMSS.sql.gz.enc  (AES-256, PBKDF2)
# Restore: bash scripts/backup-db.sh --restore-help
set -euo pipefail
if [ "${1:-}" = "--restore-help" ]; then
  cat <<'TXT'
Restore into a NEW empty Supabase project (never over the live one):
  openssl enc -d -aes-256-cbc -pbkdf2 -iter 600000 -in FILE.sql.gz.enc -pass env:BACKUP_PASSPHRASE | gunzip | sed '/^CREATE SCHEMA "public";$/d' > restore.sql
  psql "$NEW_PROJECT_DB_URL" -v ON_ERROR_STOP=1 -f restore.sql
Then repoint the app's Supabase environment variables at the new project and run `npm run health`.
TXT
  exit 0
fi
: "${SUPABASE_DB_URL:?Set SUPABASE_DB_URL (session pooler connection string)}"
: "${BACKUP_PASSPHRASE:?Set BACKUP_PASSPHRASE}"
[ "${#BACKUP_PASSPHRASE}" -ge 16 ] || { echo "BACKUP_PASSPHRASE must be at least 16 characters." >&2; exit 1; }
out="${1:-.}"; mkdir -p "$out"
file="$out/yaqeen-$(date -u +%Y%m%d-%H%M%S).sql.gz.enc"
# Default: the public schema only (orders, stock, reviews, finance, agent ledger, settings): the business data. No ownership or privileges, so it restores anywhere.
# Not included on purpose: auth.users (the founder signs in again and is re-added to `admins`) and uploaded files in Storage (keep originals elsewhere).
args=(); for sch in ${BACKUP_SCHEMAS:-public}; do args+=(--schema="$sch"); done
pg_dump "$SUPABASE_DB_URL" --no-owner --no-privileges "${args[@]}" --quote-all-identifiers \
  | gzip -9 \
  | openssl enc -aes-256-cbc -pbkdf2 -iter 600000 -salt -pass env:BACKUP_PASSPHRASE -out "$file"
bytes=$(wc -c < "$file")
[ "$bytes" -gt 2048 ] || { echo "Backup is suspiciously small ($bytes bytes); treating as failed." >&2; rm -f "$file"; exit 1; }
echo "$file ($bytes bytes)"
