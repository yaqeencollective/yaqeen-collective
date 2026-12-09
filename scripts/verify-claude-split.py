#!/usr/bin/env python3
"""Verify that every non-empty line of the pre-split CLAUDE.md (a git revision) still exists
in CLAUDE.md or docs/claude/*.md. Usage: python3 scripts/verify-claude-split.py [git-rev]
Default revision: the last commit that touched CLAUDE.md before the split (HEAD)."""
import subprocess, sys, glob
rev = sys.argv[1] if len(sys.argv) > 1 else "HEAD"
orig = subprocess.run(["git", "show", f"{rev}:CLAUDE.md"], capture_output=True, text=True, check=True).stdout.split("\n")
now = set()
for f in ["CLAUDE.md"] + sorted(glob.glob("docs/claude/*.md")):
    now |= {l.rstrip() for l in open(f, encoding="utf-8").read().split("\n")}
missing = [l for l in orig if l.strip() and l.rstrip() not in now]
print(f"original non-empty lines: {sum(1 for l in orig if l.strip())}; missing: {len(missing)}")
for l in missing[:50]: print("MISSING:", l[:160])
sys.exit(1 if missing else 0)
