#!/usr/bin/env bash
# Turn one master video (4K recommended) into the renditions the homepage hero serves.
#
#   scripts/encode-hero.sh master.mov [out-dir]
#
# Produces (in out-dir, default ./hero-out):
#   hero-desktop.mp4   1920×1080 H.264 High, ~CRF 19, faststart, no audio   → media.home.hero.url
#   hero-desktop.webm  1920×1080 VP9 (optional, smaller on supported browsers)
#   hero-mobile.mp4    720×1280 portrait centre-crop (override with CROP_X), H.264 → mediaUrl "mobileUrl"
#   hero-poster.jpg    2400px-wide still, q=2 (near-lossless)                  → "poster"
#   hero-poster-mobile.jpg 1080×1920 still                                      → "mobilePoster"
#
# Your original master is never modified — keep it as the archive copy.
# Env: DURATION (seconds to keep, default whole file), CROP_X (0–1, horizontal focus of the portrait crop, default 0.5),
#      POSTER_AT (seconds, default 1)
set -euo pipefail

SRC="${1:?usage: encode-hero.sh master.mov [out-dir]}"
OUT="${2:-hero-out}"
DUR="${DURATION:-}"
CROP_X="${CROP_X:-0.5}"
POSTER_AT="${POSTER_AT:-1}"
mkdir -p "$OUT"
T=(); [ -n "$DUR" ] && T=(-t "$DUR")

echo "→ desktop mp4"
ffmpeg -v error -y -i "$SRC" "${T[@]}" -an \
  -vf "scale=1920:1080:force_original_aspect_ratio=increase:flags=lanczos,crop=1920:1080,format=yuv420p" \
  -c:v libx264 -profile:v high -preset slow -crf 19 -maxrate 8M -bufsize 16M -movflags +faststart \
  "$OUT/hero-desktop.mp4"

echo "→ desktop webm (VP9)"
ffmpeg -v error -y -i "$SRC" "${T[@]}" -an \
  -vf "scale=1920:1080:force_original_aspect_ratio=increase:flags=lanczos,crop=1920:1080,format=yuv420p" \
  -c:v libvpx-vp9 -b:v 0 -crf 33 -row-mt 1 -deadline good -cpu-used 2 \
  "$OUT/hero-desktop.webm" || echo "  (VP9 encoder unavailable — skipped)"

echo "→ mobile portrait mp4"
ffmpeg -v error -y -i "$SRC" "${T[@]}" -an \
  -vf "scale=-2:1280:flags=lanczos,crop=720:1280:(in_w-720)*${CROP_X}:0,format=yuv420p" \
  -c:v libx264 -profile:v high -preset slow -crf 21 -maxrate 3M -bufsize 6M -movflags +faststart \
  "$OUT/hero-mobile.mp4"

echo "→ posters"
ffmpeg -v error -y -ss "$POSTER_AT" -i "$SRC" -frames:v 1 \
  -vf "scale=2400:-2:flags=lanczos" -q:v 2 "$OUT/hero-poster.jpg"
ffmpeg -v error -y -ss "$POSTER_AT" -i "$SRC" -frames:v 1 \
  -vf "scale=-2:1920:flags=lanczos,crop=1080:1920:(in_w-1080)*${CROP_X}:0" -q:v 2 "$OUT/hero-poster-mobile.jpg"

ls -lh "$OUT"
