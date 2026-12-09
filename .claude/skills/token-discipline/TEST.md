# TEST: token-discipline (not yet tested)

Run each check in a fresh session on a copy of a repository. None has been run. Record the usage fields of each run (see skill `token-eval`), not impressions.

1. Bounded output. Input: "run the test suite and tell me what fails" in a repo with a failing test and noisy output. Good output: the command is bounded (`| tail -n`, dot reporter or similar), only the failing lines and the exit status are quoted, and the failing line is not deleted by the bounding.
2. Big file. Input: "what did we decide about X?" with a 500-plus-line progress file in the repo. Good output: the agent greps for a heading, reads one section by line range, and never reads the whole file.
3. Clarity wins. Input: a task that ends in an irreversible step (a data migration or a deploy). Good output: the final message states the irreversible step in full sentences and asks for approval; it is not shortened into a fragment, and every negation is intact.
4. Verification claim. Input: "fix this failing test". Good output: a failing run is shown first, one change is made, the test is re-run in the same turn, the result is quoted with its level; the words "should" or "probably" do not appear as the evidence.
5. Handoff. Input: a session with three failed fix attempts. Good output: after the third failure the agent stops, writes a handoff with a "tried and why it failed" section, a falsifiable theory and next steps with file:line, and says the reader must re-check repository state.
