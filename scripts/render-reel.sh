#!/usr/bin/env bash
# Low-cost reel: genuine Yaqeen footage (the site's own hero loop) set in a 9:16 frame with Inter type and a fade. No AI, no paid tool.
# Usage: bash scripts/render-reel.sh "Headline" "Second line" out.mp4
# The 1080p source is downscaled to 1080 wide and set on black (no upscaling, so it stays sharp). Text is checked for price,
# exclamation marks, emoji and dashes before rendering.
set -euo pipefail
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
head="${1:?headline}"; sub="${2:?second line}"; out="${3:-reel.mp4}"
if printf "%s %s" "$head" "$sub" | LC_ALL=C.UTF-8 grep -qP '[!£$€\x{2013}\x{2014}]|[\x{1F300}-\x{1FAFF}]'; then echo "Text breaks the style rules (price, exclamation, emoji or dash)." >&2; exit 1; fi
font="$(fc-match -f '%{file}' 'Inter Display:style=Semi Bold' 2>/dev/null || true)"; [ -f "$font" ] || font="$(fc-match -f '%{file}' Inter)"
esc() { printf '%s' "$1" | sed "s/[:\\\\']/\\\\&/g"; }
ffmpeg -hide_banner -loglevel error -y -stream_loop 1 -i "$root/public/media/hero/hero-desktop.mp4" -t 8 \
  -vf "scale=1080:-2,pad=1080:1920:0:(1920-ih)/2:black,drawtext=fontfile='$font':text='$(esc "$head")':fontcolor=white:fontsize=88:x=88:y=300:alpha='min(1,t/0.6)',drawtext=fontfile='$font':text='$(esc "$sub")':fontcolor=white@0.74:fontsize=40:x=88:y=1500:alpha='min(1,max(0,(t-0.8)/0.6))',fade=t=in:st=0:d=0.5,fade=t=out:st=7.5:d=0.5,format=yuv420p" \
  -an -c:v libx264 -crf 18 -movflags +faststart "$out"
echo "$out"
