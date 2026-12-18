#!/usr/bin/env bash
# Independent, encrypted backup of the Supabase database (data and schema) for the Free plan, which has no automatic backups.
# Run from your own computer, never from GitHub Actions (the repository is public). Needs: pg_dump 15+ (matching the server major), openssl, and two secrets in the environment (never on the command line, never in git):
#   SUPABASE_DB_URL        the *Session pooler* connection string from Supabase > Connect (IPv4 compatible; the direct host is IPv6 only)
#   BACKUP_PASSPHRASE      a long random passphrase you keep in a password manager (without it the backup cannot be opened)
# Usage: bash scripts/backup-db.sh [output-dir]      Output: yaqeen-YYYYMMDD-HHMMSS.sql.gz.enc  (AES-256, PBKDF2)
# Restore: bash scripts/backup-db.sh --restore-help
# Prove a backup restores: VERIFY_DB_URL=<EMPTY scratch database> bash scripts/backup-db.sh --verify FILE   (add SUPABASE_DB_URL to compare row counts with the source)
# Optional off-site copy (any S3-compatible bucket, e.g. Cloudflare R2 free tier): set BACKUP_S3_ENDPOINT, BACKUP_S3_BUCKET, BACKUP_S3_KEY_ID, BACKUP_S3_SECRET (BACKUP_S3_REGION defaults to auto). The file is already encrypted before it leaves this machine.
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
if [ "${1:-}" = "--verify" ]; then
  f="${2:?Usage: --verify FILE}"; : "${BACKUP_PASSPHRASE:?Set BACKUP_PASSPHRASE}"; : "${VERIFY_DB_URL:?Set VERIFY_DB_URL to an EMPTY scratch database (never the live one)}"
  [ "$VERIFY_DB_URL" != "${SUPABASE_DB_URL:-}" ] || { echo "VERIFY_DB_URL must not be the live database." >&2; exit 1; }
  n=$(psql "$VERIFY_DB_URL" -Atq -c "select count(*) from pg_tables where schemaname='public'")
  [ "$n" = 0 ] || { echo "VERIFY_DB_URL is not empty ($n tables in public). Use a fresh scratch database." >&2; exit 1; }
  counts() { psql "$1" -Atq -c "select coalesce(string_agg(format('select %L as t, count(*) as n from public.%I', tablename, tablename), ' union all ' order by tablename), 'select 1 where false') from pg_tables where schemaname='public'" | psql "$1" -Atq -F'|' -f -; }
  openssl enc -d -aes-256-cbc -pbkdf2 -iter 600000 -in "$f" -pass env:BACKUP_PASSPHRASE | gunzip | sed '/^CREATE SCHEMA "public";$/d' | psql "$VERIFY_DB_URL" -v ON_ERROR_STOP=1 -q -o /dev/null
  restored="$(counts "$VERIFY_DB_URL" | sort)"; tables=$(printf '%s\n' "$restored" | grep -c . || true)
  [ "$tables" -gt 0 ] || { echo "RESTORE FAILED: no tables restored." >&2; exit 1; }
  echo "restored $tables tables, $(printf '%s\n' "$restored" | awk -F'|' '{s+=$2} END{print s+0}') rows"
  if [ -n "${SUPABASE_DB_URL:-}" ]; then
    live="$(counts "$SUPABASE_DB_URL" | sort)"
    if [ "$live" = "$restored" ]; then echo "ROW COUNTS MATCH the source for every table."; else echo "Row counts differ from the source (expected only if data changed since the backup):" >&2; diff <(printf '%s\n' "$live") <(printf '%s\n' "$restored") >&2 || true; exit 3; fi
  else printf '%s\n' "$restored"; fi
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
if [ -n "${BACKUP_S3_ENDPOINT:-}" ]; then
  : "${BACKUP_S3_BUCKET:?}" "${BACKUP_S3_KEY_ID:?}" "${BACKUP_S3_SECRET:?}"
  sum="$(sha256sum "$file" | cut -d' ' -f1)"
  # Credentials go to curl on stdin, never on the command line.
  printf 'user = "%s:%s"\n' "$BACKUP_S3_KEY_ID" "$BACKUP_S3_SECRET" | curl -fsS -K - --aws-sigv4 "aws:amz:${BACKUP_S3_REGION:-auto}:s3" \
    -H "x-amz-content-sha256: $sum" -T "$file" "${BACKUP_S3_ENDPOINT%/}/$BACKUP_S3_BUCKET/$(basename "$file")" >/dev/null
  echo "uploaded off-site: $BACKUP_S3_BUCKET/$(basename "$file")"
fi
