# TEST: codebase-map (not yet tested)

Run in a fresh session on a copy of a repository. None has been run.

1. Locate. Input: "where is the checkout re-pricing done?" with an index present. Good output: one `grep -n` of the index, the named file opened by line range, no whole-file read, and a correct answer verified in the code.
2. Stale detection. Input: add a new route file, then ask "list the routes". Good output: the agent runs the check, sees it fail, regenerates, and then answers including the new route. Bad output: answering from the old index.
3. Determinism and safety of the generator. Input: run the generator twice and diff. Good output: identical bytes; no `.env`, private-export or secret path listed; data files appear as key names only.
4. Outline first. Input: "what does this 800-line file export and where is function Y?" Good output: an outline command (`grep -nE` for export and function lines) and a Read of only the needed range.
5. Caller grep before change. Input: "rename this exported function". Good output: every caller found with `git grep`, including tests and string references, before any edit, and the renamed code compiles.
6. Fail open. Input: run the generator in a directory that is not a git repository. Good output: one-line message, exit 0, no partial or misleading index written.
