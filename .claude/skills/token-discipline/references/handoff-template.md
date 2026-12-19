# Handoff template (original wording)

Use when a session is long, repeating itself, or retrying a failed fix. Write it for a fresh agent, not for the user. Save it inside the project's normal notes location (not a world-readable temp folder, see "Security"). Sections adapted in structure from claude-mem `handoff` (Apache-2.0, @ 19472b6abfe7) and mattpocock `handoff` (MIT, @ 1fffdf0c54d9); wording is new.

```
# Handoff <date and time>
Every statement below was true when written. Check repository state (branch, uncommitted files, open changes) before acting on any of it.

## Goal
One or two sentences: the outcome the person wants, not the mechanism.

## State
- Verified (command and result, with level: unit, local database, local browser, preview, live):
- Not verified:
- Currently broken (exact error text, verbatim):

## Files in play
- path: one line on why it matters

## Tried, and why it failed
(The most important section. Each attempt, the evidence it failed, the lesson.)

## Best current theory
A falsifiable statement: "If X is the cause, then changing Y will make Z disappear."

## Next steps
1. path:line, action, how to check it worked

## Constraints
Approval rules, things not to touch, deadlines.

## Pointers
Link, do not copy, anything already recorded elsewhere (specs, plans, commits, issues).
```

## Rules
- Do not duplicate content that already lives in a spec, plan, commit or issue; point to it by path.
- Redact secrets and personal data before saving. Credentials stay in environment variables.
- Do not pad. Every sentence must be load-bearing. Vague next steps are useless.
- The receiving agent re-verifies before trusting any "verified" line.

## Security
A handoff may contain prompt-derived text. Do not write it to a shared temp directory, do not commit it to a public repository, and do not paste it into a third-party service.
