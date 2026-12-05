#!/usr/bin/env bash
# Restores the parts of the dev toolkit that are NOT committed (too large / binaries).
# Pinned, idempotent, fails soft (never blocks a session). Run by the SessionStart hook in
# .claude/settings.json, or by hand:  bash scripts/restore-dev-toolkit.sh
#
# Committed already:  .claude/skills/{animate,break-ui,emil-design-eng,improve-animations,review-animations}
#                     (emilkowalski/skills @ f2a50de, MIT)  and  .claude/skills/impeccable + .claude/agents
#                     (pbakaus/impeccable 0.1.36, Apache-2.0, installed with --no-hooks).
# Restored here:      Taste skill (Leonxlnx/taste-skill, MIT) — 40 MB incl. photo assets, so pinned by commit.
#                     Impeccable engine binary (~/.impeccable/bin, checksum-verified by its own launcher).
# See docs/THIRD_PARTY_SKILLS.md. Bump a pin only after reviewing the upstream diff.
set -u
ROOT="$(cd "$(dirname "$0")/.." && pwd)"

TASTE_REPO="https://github.com/Leonxlnx/taste-skill.git"
TASTE_SHA="952435f63acece7d2fcb4b4d3c1786c1c43603e0"
TASTE_DEST="$ROOT/.claude/skills/design-taste-frontend"

# 1. Taste skill (pinned commit)
if [ "$(cat "$TASTE_DEST/.pinned-sha" 2>/dev/null)" = "$TASTE_SHA" ] && [ -f "$TASTE_DEST/SKILL.md" ]; then
  echo "taste: ok ($TASTE_SHA)"
else
  tmp="$(mktemp -d)"
  if git -C "$tmp" init -q && git -C "$tmp" fetch -q --depth 1 "$TASTE_REPO" "$TASTE_SHA" && git -C "$tmp" checkout -q FETCH_HEAD \
     && [ -f "$tmp/skills/taste-skill/SKILL.md" ]; then
    rm -rf "$TASTE_DEST" && mkdir -p "$(dirname "$TASTE_DEST")" && cp -R "$tmp/skills/taste-skill" "$TASTE_DEST" \
      && echo "$TASTE_SHA" > "$TASTE_DEST/.pinned-sha" && echo "taste: restored ($TASTE_SHA)"
  else
    echo "taste: could not fetch $TASTE_REPO@$TASTE_SHA (network?) — skipped" >&2
  fi
  rm -rf "$tmp"
fi

# 2. Impeccable: telemetry off by default (owner decision), engine binary via its verified launcher
mkdir -p "$HOME/.impeccable"
[ -f "$HOME/.impeccable/config.json" ] || echo '{"telemetry": false}' > "$HOME/.impeccable/config.json"
IMP="$ROOT/.claude/skills/impeccable/scripts/impeccable"
if [ -x "$IMP" ] || [ -f "$IMP" ]; then
  if timeout 90 sh "$IMP" --version >/dev/null 2>&1; then echo "impeccable: ok"; else echo "impeccable: engine unavailable (needs impeccable.style on the environment allowlist) — skipped" >&2; fi
fi
exit 0
