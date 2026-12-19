#!/usr/bin/env python3
"""Check that no non-empty line of FILE at git REV is lost after a split.
Usage: python3 scripts/verify-split.py REV FILE target1 [target2 ...]   (targets may be globs)
Every non-empty line of REV:FILE must appear in FILE (working tree) or in one of the targets."""
import subprocess, sys, glob
rev, f, *targets = sys.argv[1:]
orig = subprocess.run(["git", "show", f"{rev}:{f}"], capture_output=True, text=True, check=True).stdout.split("\n")
now = set()
for p in [f] + [g for t in targets for g in sorted(glob.glob(t))]:
    now |= {l.rstrip() for l in open(p, encoding="utf-8").read().split("\n")}
missing = [l for l in orig if l.strip() and l.rstrip() not in now]
print(f"{f}@{rev}: original non-empty lines {sum(1 for l in orig if l.strip())}; missing {len(missing)}")
for l in missing[:40]: print("MISSING:", l[:160])
sys.exit(1 if missing else 0)
