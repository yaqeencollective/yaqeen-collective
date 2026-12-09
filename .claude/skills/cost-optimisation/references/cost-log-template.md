# Cost-per-approved-output log

Purpose: spending decisions follow evidence. Record per run or per batch. Source of the rule: the project cost principle (agents screen shows cost, outputs approved and cost per approved output, flags spend with no approved output; time saved and revenue stay "not measured" until genuinely measured, never estimated) plus the provider-billed-totals rule from caveman's honest-numbers note (extraction 04-caveman.md).

Keep the log outside any public repository if rows include prompts or customer-linked data; rows should hold only counts, ids and money.

| Field | Meaning | Source of truth |
|---|---|---|
| date | run date | clock |
| task / agent | what was attempted | own record |
| tool and model | provider, model id, advisor on/off, effort | session or run config |
| units | input, output, cache read, cache write tokens, or credits | provider usage fields (never estimated) |
| cost | money actually charged or list-price from a verified price table, labelled which | invoice, provider dashboard, or the model price table the project maintains |
| produced | outputs generated | count |
| approved | outputs a human approved for use | count, from the approval record |
| cost per approved | cost divided by approved | computed; if approved = 0 and cost > 0 write "no approved output" and flag |
| time (optional) | minutes of human time spent reviewing | only if recorded, else "not measured" |
| notes | retries, failures, safety issues | free text |

## Rules
- Unknown is written "not measured". An estimate is never entered in a measured column.
- List-price figures from `/usage` are a local estimate (docs), not an invoice; label them so.
- Revisit any tool or agent with three consecutive runs and no approved output: pause it and re-run the ladder (`SKILL.md`).
- Caps are maximums. A run that stays under the cap but produces nothing approved is still a loss.
