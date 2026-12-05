#!/usr/bin/env bash
# Dev-toolkit restore + verify. Pinned, idempotent, cheap when everything is already in place.
#
#   bash scripts/restore-dev-toolkit.sh           restore only what is missing / differs from its pin (SessionStart hook)
#   bash scripts/restore-dev-toolkit.sh --check   verify only, never download; prints a status summary
#
# Output policy (keeps session context small): silent when all is well; prints "TOOLKIT:" lines only when it
# restored something or when something required is unavailable ("TOOLKIT WARNING"). Status is also written to
# .claude/.toolkit-status (gitignored). Always exits 0 so a failure can never block a session.
#
# Committed (nothing to restore): .claude/skills/{animate,break-ui,emil-design-eng,improve-animations,review-animations}
#   (emilkowalski/skills @ f2a50de, MIT) and .claude/skills/impeccable + .claude/agents (pbakaus/impeccable, Apache-2.0).
# Restored here: Taste (Leonxlnx/taste-skill, MIT; 40 MB so not committed) pinned by commit; the Impeccable engine
#   binary pinned by the version in .claude/skills/impeccable/scripts/VERSION and verified against the SHA-256 in
#   .claude/skills/impeccable/scripts/engine-checksums.txt. Sources/licences: docs/THIRD_PARTY_SKILLS.md.
set -u
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
CHECK_ONLY=0; [ "${1:-}" = "--check" ] && CHECK_ONLY=1
SKILLS="$ROOT/.claude/skills"
STATUS="$ROOT/.claude/.toolkit-status"
warn=(); note=()

TASTE_REPO="https://github.com/Leonxlnx/taste-skill.git"
TASTE_SHA="952435f63acece7d2fcb4b4d3c1786c1c43603e0"
TASTE_DEST="$SKILLS/design-taste-frontend"

# ---- 1. Taste: restore only if missing or pinned commit differs ------------------------------------------------
if [ "$(cat "$TASTE_DEST/.pinned-sha" 2>/dev/null)" = "$TASTE_SHA" ] && [ -f "$TASTE_DEST/SKILL.md" ]; then
  :
elif [ "$CHECK_ONLY" = 1 ]; then
  warn+=("Taste (design-taste-frontend) missing or not at pinned commit ${TASTE_SHA:0:7}")
else
  tmp="$(mktemp -d)"
  if git -C "$tmp" init -q 2>/dev/null && timeout 120 git -C "$tmp" fetch -q --depth 1 "$TASTE_REPO" "$TASTE_SHA" 2>/dev/null \
     && git -C "$tmp" checkout -q FETCH_HEAD 2>/dev/null && [ -f "$tmp/skills/taste-skill/SKILL.md" ]; then
    rm -rf "$TASTE_DEST" && mkdir -p "$SKILLS" && cp -R "$tmp/skills/taste-skill" "$TASTE_DEST" \
      && echo "$TASTE_SHA" > "$TASTE_DEST/.pinned-sha" \
      && note+=("restored Taste @${TASTE_SHA:0:7}; it loads as a skill from the NEXT session")
  else
    warn+=("Taste could not be restored from $TASTE_REPO @${TASTE_SHA:0:7} (github.com blocked or offline?)")
  fi
  rm -rf "$tmp"
fi

# ---- 2. Impeccable engine: checksum-verify; download (via its own verified launcher) only if absent/mismatched ----
IMP_DIR="$SKILLS/impeccable/scripts"
if [ -f "$IMP_DIR/VERSION" ] && [ -f "$IMP_DIR/engine-checksums.txt" ]; then
  VER="$(tr -d '[:space:]' < "$IMP_DIR/VERSION")"
  case "$(uname -s)-$(uname -m)" in
    Linux-x86_64) ASSET="impeccable-linux-x64" ;;  Linux-aarch64|Linux-arm64) ASSET="impeccable-linux-arm64" ;;
    Darwin-arm64) ASSET="impeccable-darwin-arm64" ;; Darwin-x86_64) ASSET="impeccable-darwin-x64" ;; *) ASSET="" ;;
  esac
  EXPECT="$(awk -v v="$VER" -v a="$ASSET" '$1==v && $2==a {print $3}' "$IMP_DIR/engine-checksums.txt")"
  BIN="$HOME/.impeccable/bin/$VER/impeccable"
  sum() { sha256sum "$BIN" 2>/dev/null | cut -d' ' -f1; }
  if [ -z "$EXPECT" ]; then
    warn+=("Impeccable engine: no pinned checksum for $(uname -s)-$(uname -m) v$VER")
  elif [ "$(sum)" = "$EXPECT" ]; then
    :
  elif [ "$CHECK_ONLY" = 1 ]; then
    warn+=("Impeccable engine v$VER missing or checksum mismatch (needs impeccable.style on the environment allowlist)")
  else
    timeout 120 sh "$IMP_DIR/impeccable" --version >/dev/null 2>&1
    if [ "$(sum)" = "$EXPECT" ]; then note+=("downloaded Impeccable engine v$VER (checksum verified)")
    else warn+=("Impeccable engine v$VER could not be downloaded/verified (needs impeccable.style on the environment allowlist). Impeccable's skill text still loads; its detect/context scripts will not run.")
    fi
  fi
  # privacy default: telemetry off (owner decision)
  mkdir -p "$HOME/.impeccable"
  if [ ! -f "$HOME/.impeccable/config.json" ]; then echo '{"telemetry": false}' > "$HOME/.impeccable/config.json"
  elif grep -q '"telemetry": *true' "$HOME/.impeccable/config.json"; then sed -i 's/"telemetry": *true/"telemetry": false/' "$HOME/.impeccable/config.json"; fi
else
  warn+=("Impeccable skill files missing from .claude/skills/impeccable (they are committed — git checkout .claude)")
fi

# ---- 3. Required skills + MCP config present? --------------------------------------------------------------------
for s in animate break-ui emil-design-eng improve-animations review-animations impeccable design-taste-frontend; do
  [ -f "$SKILLS/$s/SKILL.md" ] || warn+=("skill '$s' unavailable (no $SKILLS/$s/SKILL.md)")
done
grep -q '@playwright/mcp@' "$ROOT/.mcp.json" 2>/dev/null || warn+=("Playwright MCP not pinned in .mcp.json")

# ---- report --------------------------------------------------------------------------------------------------------
{ echo "checked: $(date -u +%FT%TZ)"
  if [ ${#warn[@]} -eq 0 ]; then echo "result: OK"; else echo "result: PROBLEMS"; printf 'warn: %s\n' "${warn[@]}"; fi
  [ ${#note[@]} -gt 0 ] && printf 'note: %s\n' "${note[@]}"; } > "$STATUS" 2>/dev/null
for n in "${note[@]:-}"; do [ -n "$n" ] && echo "TOOLKIT: $n"; done
for w in "${warn[@]:-}"; do [ -n "$w" ] && echo "TOOLKIT WARNING: $w — run: bash scripts/restore-dev-toolkit.sh"; done
[ "$CHECK_ONLY" = 1 ] && [ ${#warn[@]} -eq 0 ] && echo "TOOLKIT OK: 7 skills + Playwright pin present; Impeccable engine checksum verified; Taste @${TASTE_SHA:0:7}"
exit 0
