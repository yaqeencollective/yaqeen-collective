#!/usr/bin/env bash
# Turn one master video (4K recommended) into the renditions the homepage hero serves.
#
#   scripts/encode-hero.sh master.mov [out-dir]
#
# Produces (in out-dir, default ./hero-out):
#   hero-desktop.mp4   1920×1080 H.264 High, ~CRF 19, faststart, no audio   → media.home.hero.url
#   hero-desktop.webm  1920×1080 VP9 (optional, smaller on supported browsers)
#   hero-mobile.mp4    720×1280 portrait centre-crop (override with CROP_X), H.264 → mediaUrl "mobileUrl"
#   hero-desktop-2160.mp4/.webm  3840×2160, ONLY when the master is genuinely ≥3600px wide → media.home.hero.url4k / webm4kUrl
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

# 4K is produced ONLY from a genuine 4K master. A 1080p source is never upscaled: that would be bigger, not sharper.
SRC_W="$(ffprobe -v error -select_streams v:0 -show_entries stream=width -of csv=p=0 "$SRC" | head -1)"
if [ "${SRC_W:-0}" -ge 3600 ]; then
  echo "→ 4K master detected (${SRC_W}px wide): also encoding hero-desktop-2160 renditions"
  ffmpeg -v error -y -i "$SRC" "${T[@]}" -an \
    -vf "scale=3840:2160:force_original_aspect_ratio=increase:flags=lanczos,crop=3840:2160,format=yuv420p" \
    -c:v libx264 -profile:v high -preset slow -crf 20 -maxrate 20M -bufsize 40M -movflags +faststart \
    "$OUT/hero-desktop-2160.mp4"
  ffmpeg -v error -y -i "$SRC" "${T[@]}" -an \
    -vf "scale=3840:2160:force_original_aspect_ratio=increase:flags=lanczos,crop=3840:2160,format=yuv420p" \
    -c:v libvpx-vp9 -b:v 0 -crf 32 -row-mt 1 -deadline good -cpu-used 2 \
    "$OUT/hero-desktop-2160.webm" || echo "  (VP9 encoder unavailable, skipped)"
  echo "  → set media.home.hero.url4k / webm4kUrl (served only to landscape screens 2200px+ wide)"
else
  echo "→ source is ${SRC_W:-?}px wide: no 4K rendition made (a 1080p source is never upscaled)"
fi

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
