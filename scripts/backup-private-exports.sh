#!/usr/bin/env bash
# Run on YOUR computer (not in Git, not in the cloud session). Downloads the Shopify media listed in
# private-exports/shopify/files-manifest.json and packs everything in private-exports/ into ONE
# AES-256 encrypted archive. You type the passphrase locally; it is never stored or sent anywhere.
# Needs: bash, curl, jq, tar, openssl.   Usage: bash scripts/backup-private-exports.sh [output-dir]
set -euo pipefail
cd "$(dirname "$0")/.."
SRC=private-exports
[ -d "$SRC" ] || { echo "No $SRC folder here. Download it from Supabase Storage (private-exports) first."; exit 1; }
OUT="${1:-$HOME}"
M="$SRC/shopify/files-manifest.json"
if [ -f "$M" ]; then
  mkdir -p "$SRC/shopify/media"
  jq -r '.[] | select(.url != null) | [.id, .url] | @tsv' "$M" | while IFS=$'\t' read -r id url; do
    name="$(basename "${url%%\?*}")"
    [ -s "$SRC/shopify/media/$name" ] || curl -fsSL "$url" -o "$SRC/shopify/media/$name" || echo "FAILED: $name"
  done
fi
STAMP="$(date +%Y-%m-%d)"
ARCHIVE="$OUT/yaqeen-shopify-archive-$STAMP.tar.gz.enc"
tar -czf - "$SRC" | openssl enc -aes-256-cbc -pbkdf2 -iter 600000 -salt -out "$ARCHIVE"
shasum -a 256 "$ARCHIVE" 2>/dev/null || sha256sum "$ARCHIVE"
echo "Encrypted archive: $ARCHIVE"
echo "Keep two copies (e.g. an external drive and a private cloud vault). Restore with:"
echo "  openssl enc -d -aes-256-cbc -pbkdf2 -iter 600000 -in <file> | tar -xzf -"
