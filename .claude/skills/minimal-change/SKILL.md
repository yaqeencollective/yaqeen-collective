---
name: minimal-change
description: Write the smallest complete change and keep replies short, without cutting safety. Use for routine edits, bug fixes and reviews in this repo to avoid over-engineering and wasted tokens. Distilled from the ponytail skill; our payment, auth and RLS rules always win over brevity.
---

# Minimal change

Before writing, list every place the change must reach: callers, tests, fixtures, config, exports, docs.

Take the first rung that fully works:
1. Does it need to exist at all? 2. Is it already in the codebase? 3. Does the platform or standard library do it? 4. Is it an installed dependency? 5. Can it be one line? 6. Otherwise the minimum that works.

- **Bug fix:** grep every caller first, fix the root cause once in shared code.
- **Never cut:** validation at trust boundaries, error handling that protects data, security, accessibility, Stripe webhook idempotency, RLS and admin checks, commercial numbers staying in config.
- **Tests:** non-trivial logic (branches, loops, parsers, money, security) gets one small test.
- **Shortcut comments:** `shortcut: <the limit>, <when to upgrade>`.
- **Replies:** end with one or two lines on what was skipped or not checked, plus any risk. Review findings state what the code does, what goes wrong, the fix, and the cost of skipping it.
