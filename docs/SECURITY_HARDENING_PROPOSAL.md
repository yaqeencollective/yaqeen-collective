# Security hardening proposal: Playwright MCP and Supabase MCP (9 Dec 2026)

Status: **PROPOSED, NOTHING APPLIED.** No settings, connector or `.mcp.json` file was changed for this document. Each change below needs the founder's explicit approval (it alters Claude tool permissions or connector scope).

Verification level: option names for Playwright come from `npx @playwright/mcp@0.0.86 --help` (the version already pinned in `.mcp.json`); Supabase options come from the Supabase MCP documentation fetched on 9 Dec 2026. Neither change has been tried, so every consequence below is reasoned, not observed.

## What exists today (observed)
- `.mcp.json`: Playwright MCP pinned to 0.0.86, `--headless --no-sandbox --isolated`, output to `/tmp/playwright-mcp`. `--isolated` keeps the browser profile in memory. File access is restricted to the workspace and `file://` navigation is blocked by default, and `--allow-unrestricted-file-access` is not set.
- The cloud environment's network allowlist is the real network boundary. Playwright's own help text says `--allowed-origins` and `--blocked-origins` "do not serve as a security boundary and do not affect redirects", so the proposal does not rely on them.
- Supabase MCP is the claude.ai connector. In this session it exposes account-level tools (create, pause and restore project, list organisations), write tools (`apply_migration`, `execute_sql`, Edge Function deploy and secrets, branching) and read tools. `list_projects` shows one project in the account (`pfeabqpmnkjlfrkwynpc`), so cross-project exposure is nil today.

## A. Playwright permission restrictions
Proposed addition to the project's `.claude/settings.json` (merged with the existing `hooks` block):
```json
{
  "permissions": {
    "deny": ["mcp__playwright__browser_run_code_unsafe"],
    "ask": ["mcp__playwright__browser_file_upload"]
  }
}
```
| Change | Why | Consequence |
|---|---|---|
| deny `browser_run_code_unsafe` | Runs arbitrary code in the Playwright server process, outside the page sandbox | None for current work: every check so far used snapshot, click, evaluate, screenshot. If a future test truly needs it, the founder re-enables it for that session |
| ask on `browser_file_upload` | Lets a page request a local file be attached | One extra prompt when a test uploads a file (the admin media upload test); otherwise none |
| (optional) add `--block-service-workers` to the `.mcp.json` args | Stops a visited page registering a persistent service worker | The site has no service worker in `src` or `public` (searched), so no effect now; a future PWA test would need it removed |
| keep `--no-sandbox` | Required because the container runs as root; removing it makes Chromium fail to start | Accepted risk: the container is ephemeral, holds no customer data and no secrets in the browser profile |

`browser_evaluate` stays allowed: it runs inside the page, not in the server, and is used for real checks.

Approval needed: founder, because it changes Claude permission settings for this repository. Rollback: revert the commit that adds it.

## B. Supabase MCP project scope
Recommended hosted-MCP URL (documented parameters `project_ref`, `read_only`, `features`):
```
https://mcp.supabase.com/mcp?project_ref=pfeabqpmnkjlfrkwynpc&read_only=true&features=database,debugging,development,docs
```
| Parameter | Effect (from the docs) | Consequence here |
|---|---|---|
| `project_ref` | Scopes to one project and disables account tools (create, pause, restore project, cost tools) | No accidental new paid project or pause of the live one. Needed only if the founder ever wants Claude to create a project |
| `read_only=true` | All queries run as a read-only Postgres user | `apply_migration` and write SQL will fail. Migrations (all applied so far through the connector) would need a deliberate write session or the Supabase CLI |
| `features=database,debugging,development,docs` | Leaves out Edge Functions, branching and storage groups | Edge Function deploy and secret tools disappear; none is used by the site today |
Two profiles are suggested: **read** (default, the URL above) and **migrate** (same URL without `read_only=true`), used only in a session where the founder has approved a specific migration, then switched back.

What I could not verify: whether the claude.ai connector settings let the founder edit these URL parameters. If they do not, the options are a second custom connector with the URL above, or a project-level `.mcp.json` entry (needs the founder's one-time OAuth login in a browser, which a cloud session cannot complete). Do not create a personal access token for this: the documentation reserves tokens for CI, and a token is a long-lived credential.

Supabase's own guidance is not to connect MCP to production data. The project holds only test and seed data today, but after the first real customer it counts as production: read-only plus project scope becomes the minimum, and writes go through reviewed migration files.

Approval needed: founder, in the claude.ai connector settings (a connector change on their account). I will not change connectors.

## C. Related deny-list I recommend (not applied)
These tools exist in this session and can spend money or contact real people, which our standing rules forbid without approval. A deny rule makes the rule mechanical instead of relying on judgment:
`mcp__Vercel__buy_domain`, `mcp__Vercel__create_or_transfer_domain`, `mcp__Resend__send-email`, `mcp__Resend__send-batch-emails`, `mcp__Resend__send-broadcast`, `mcp__Gmail__send_message`, `mcp__Gmail__forward`, `mcp__Gmail__reply`.
Consequence: Resend test emails from a session would need the rule lifted (the app's own mailer is unaffected). Approval: founder.

## D. Confirmation that nothing confidential is exposed (checked 9 Dec 2026)
- Every git-tracked file was scanned for Stripe, webhook, JWT, GitHub, Supabase token, Resend and Anthropic key patterns. Three test files matched, all fixtures with the literal text "test" or "not-real" (for example `sk-ant-test-key-not-real-...`): no real credential found. A scan is pattern-based, so it cannot prove absence; `.env*` is git-ignored.
- The only credential on this cloud environment is a network secret for `mcp.stripe.com` named as a test restricted key; its value was never printed or written to a file.
- The Supabase project reference in this document is public already (it is the host in `NEXT_PUBLIC_SUPABASE_URL`). No keys, tokens, customer data or employer material are in this document.
- Playwright screenshots go to `/tmp/playwright-mcp` outside the repository (and `.playwright-mcp/` is git-ignored).
