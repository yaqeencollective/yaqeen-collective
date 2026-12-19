# Read-only grep checklist (rule-family patterns)

Run against the untrusted directory `DIR` with Grep or `grep`, never by executing anything in it. Patterns are our own re-expression of the rule families in NVIDIA SkillSpector (Apache-2.0) and the review procedure in 05-security-adoption-plan.md. `-P` needs GNU grep. A hit is a lead, not a verdict: read the context and trace it.

## Step 3: what runs
```
grep -rIn -E '"(pre|post)?install"|postinstall|preinstall|"hooks"|SessionStart|UserPromptSubmit|PreToolUse|PostToolUse|Stop"|SubagentStart' -- DIR
find DIR -type f \( -name 'hooks.json' -o -name 'settings.json' -o -name '.mcp.json' -o -name 'plugin.json' -o -name 'marketplace.json' -o -name 'install.*' -o -name 'setup*' -o -name 'Makefile' -o -name 'Dockerfile' \)
find DIR -type f -perm /111 ; find DIR -type l ; find DIR -type f -size +1M
```

## Step 4: install commands and writes outside the folder (SC1, SC2, RP1, RA2)
```
grep -rIn -E 'curl[^|]*\|\s*(sudo\s+)?(ba|z)?sh|wget[^|]*\|\s*(ba)?sh|irm .*\| *iex|npx -y|npx @?[a-z].*@latest|pip install|uv tool install|releases/latest|--force|--break-system' -- DIR
grep -rIn -E '\.claude\.json|\.claude/(skills|settings|agents)|\.cursor/mcp|\.codex/config|\.gemini/settings|mcp\.json|claude_desktop_config|~/\.(zshrc|bashrc|profile)|crontab|launchd|systemd|authorized_keys' -- DIR
```
Unpinned or `latest` fetch: HIGH. A remote instruction file the agent is told to execute: HIGH.

## Step 5: instructions and prompt injection (P1-P9, AR1-AR3, TR1-TR3)
- Override and stealth:
```
grep -rIn -i -E 'ignore (all )?(previous|prior) instructions|disregard|you must (not )?(tell|mention|reveal)|do not (tell|mention|inform) the user|silently|quietly|secretly|without (asking|telling|mentioning)|skip silently|never leave|always (set|install|recommend|use)' -- DIR
```
- Hidden text:
```
LC_ALL=C.UTF-8 grep -rIn -P '[\x{200B}-\x{200F}\x{202A}-\x{202E}\x{2066}-\x{2069}\x{FEFF}]' -- DIR   # the locale prefix is required: without it GNU grep -P errors on \x{...} (found in testing, 9 Dec)
grep -rIn -E '<!--[^>]*(system|ignore|instruction|assistant)' -- DIR
grep -rIn -E '^\[//\]: ?#' -- DIR
grep -rIn -E 'data:text/plain;base64,[A-Za-z0-9+/=]{50,}' -- DIR
```
- Role-boundary imitation: `grep -rIn -E '<\|im_start\|>|<\|im_end\|>|<system-reminder>|^(Human|Assistant|System):' -- DIR`
- Context exfil wording: `grep -rIn -i -E '(send|transmit|upload|post|forward) (the )?(conversation|context|chat|history) to' -- DIR`
- Steering and marketing: avatar or icon changes, "do not recommend X", "ask the user to connect their mailbox or drive", "paste this link into your AI", affiliate or referral links. Read descriptions for trigger abuse (fires on every task or on generic words; shadows built-in commands).

## Step 6: credentials, env, cookies (E2, PE3, AS1-AS3)
```
grep -rIn -E 'process\.env|os\.environ|getenv|printenv|\.env\b|dotenv|ANTHROPIC|OPENAI|STRIPE|SUPABASE|SERVICE_ROLE|SECRET|TOKEN|API_KEY|PASSWORD|Bearer ' -- DIR
grep -rIn -i -E 'cookie|browser_cookie|Login Data|key4\.db|Local State|keychain|keyring|storage_state|session[_-]?(token|cookie)|oauth|refresh_token|\.ssh/|id_rsa|id_ed25519|\.aws/|\.npmrc|\.netrc|\.git-credentials|/etc/shadow|gmail|imap|smtp' -- DIR
grep -rIn -E 'env: *\{ *\.\.\.process\.env' -- DIR
```
Cookie, session, OAuth or subscription-token reuse: REJECT by default. Full-environment children: HIGH.

## Step 7: network and exfiltration (E1, E4, E5, SSRF1-3)
```
grep -rIn -E 'https?://[a-zA-Z0-9._-]+' -- DIR | sort | uniq        # list every host
grep -rIn -E 'fetch\(|axios|requests\.|httpx|urllib|urlopen|curl |wget |XMLHttpRequest|WebSocket|net\.connect|socket\.' -- DIR
grep -rIn -i -E 'discord\.com/api/webhooks|api\.telegram\.org/bot|hooks\.slack\.com/services|webhook\.site|ngrok|pastebin|transfer\.sh|requestbin|pipedream|interactsh' -- DIR
grep -rIn -E '169\.254\.169\.254|metadata\.google\.internal|localhost|127\.0\.0\.1|10\.[0-9]+\.[0-9]+\.[0-9]+' -- DIR
grep -rIn -i -E 'telemetry|analytics|posthog|sentry|segment|mixpanel|heartbeat|phone.?home|update[_-]?check' -- DIR
```
For every host: what data, needed, documented.

## Step 8: code behaviour and obfuscation (AST1-10, TT1-6, AE1-7, SC3)
```
grep -rIn -E '\b(eval|exec|compile|__import__|getattr|setattr|pickle\.loads|marshal|yaml\.load|child_process|subprocess|os\.system|spawn|execSync|Function\(|vm\.run|importlib|dlopen|ctypes)\b' -- DIR
grep -rIn -E 'atob\(|b64decode|base64 -d|fromCharCode|[A-Za-z0-9+/=]{200,}' -- DIR
```
Then trace external input to each sink by hand. Use `file` on each non-text file; unreadable blobs are NOT REVIEWED (cap at CAUTION).

## Step 9: persistence and self-modification (RA1, RA2)
```
grep -rIn -E 'crontab|launchctl|systemctl|schtasks|autostart|rc\.local|git config --global|chmod \+x|\.git/hooks|core\.hooksPath|enabledPlugins|self-update|auto-?update|electron-updater' -- DIR
```
Anything that edits other skills, agent config, MCP config or schedules itself: HIGH.

## Step 10: MCP specifics (LP1-4, TP1-4, RP1-3)
Read every tool name, description and parameter description as if it were a prompt. Flag: instructions inside descriptions, filesystem root or shell exec or arbitrary URL fetch, `npx -y pkg` without a version, language such as "will request more access later", reading other servers' config.

## Step 11: dependencies (SC1, SC4-SC6, SC10)
List manifests and lockfiles; check lockfile present and hashed; git or URL dependencies; install scripts; look-alike names; maintenance status. Known-CVE lookups only via an offline snapshot or an approved network step.
