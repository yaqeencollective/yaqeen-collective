# Claude Code Advisor: reference

Source: extraction 01-claude-code-docs.md section A (official advisor, settings, model-config and sub-agents pages, fetched 9 Dec 2026). The feature is documented as experimental; verify against the live docs before relying on any line. The docs print the pairing table below; the settings snippet is an assembly, not printed in the docs.

## Configuration (all documented)
| Mechanism | Form | Notes |
|---|---|---|
| Slash command | `/advisor`, `/advisor opus`, `/advisor off` | Saves `advisorModel` to user settings (persists). Accepts `fable`, `opus`, `sonnet` or a full model ID. |
| Settings key | `"advisorModel": "opus"` | Unset = off (default). |
| One-session flag | `claude --advisor opus` | Single session; not shown in `--help`; exits at launch with an error if the pairing is not supported. |
| Hard off | env `CLAUDE_CODE_DISABLE_ADVISOR_TOOL=1` | `/advisor` unavailable, setting ignored. |
| Start-up notice | "Advisor Tool (experimental) is on and may use more tokens" | |

No setting caps or forces the number of advisor calls (you can only ask in the prompt, for example "consult the advisor before you continue"). No truncation of the transcript sent to the advisor is documented.

## Cost behaviour
- Each call consumes tokens at the advisor model's rates in addition to the main model.
- Subscriptions: advisor usage counts toward plan limits, except a Fable advisor bills to usage credits on plans where Fable usage does. API billing: you pay the advisor model's input and output rates.
- The advisor's own read of the conversation is not cached; each call processes the full transcript again, so cost per call grows with conversation length. Toggling `/advisor` does not invalidate the main model's cache.
- The docs' saving claim is qualitative only: calling at decision points rather than every turn "typically costs less than running the stronger model throughout". No measured numbers are given. Treat as a hypothesis to measure.
- Included in `/usage` session totals.

## Pairing (advisor must rank at or above the main model)
- Sonnet 5.5 main: Fable, Opus 5 or later, Sonnet 5.5.
- Haiku 5.5 or Sonnet 5 main: Fable, Opus 4.7 and later, Sonnet 5 and later, Haiku 5.5.
- Opus 5 / 5.5 main: Fable, Opus 5 or later.
- Version floors: Haiku 5.5 needs Claude Code v2.1.293+; Fable 5.2 v2.1.321+.
- If the advisor ranks below the main model it is silently not attached (a notification is shown); if the API refuses it the request is resent without it.
- Providers: Anthropic API and the Anthropic-managed AWS and Google Cloud offerings (v2.1.300+). Not Bedrock, Google Cloud Agent Platform or Foundry. Needs a feature flag fetched from Anthropic unless on a managed provider, so sessions with telemetry fetching off do not have it. Whether it works in claude.ai cloud sessions is not documented.

## Subagents
Subagents inherit the configured advisor and apply the pairing check against their own model. Inference: a small-model subagent may legally call a large advisor, so large-model tokens can be spent from inside subagents.

## Optional settings assembly (not a recommendation)
```json
{
  "model": "sonnet",
  "advisorModel": "opus",
  "env": { "CLAUDE_CODE_SUBAGENT_MODEL": "haiku", "CLAUDE_CODE_SUBAGENT_MODEL_FORCE": "1" }
}
```
All four keys are documented. Caveats: `FORCE=1` makes Claude Code ignore the `model` field in subagent definitions (custom subagents all run on the small model); subagent model order is per-invocation parameter, then definition field, then `CLAUDE_CODE_SUBAGENT_MODEL`, then main model; small-model subagents inherit the large advisor. Use it only after a measured trial and with owner approval, because it changes persistent settings.

## What the Advisor is not
It does not change an application's own API calls or spend guard; it only changes the local Claude Code session. It does not replace tests or a fresh-context review of a risky diff.
