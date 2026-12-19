# Free and low-cost model access: comparison and recommendation

Date: 9 Dec 2026. Nothing was installed, purchased, generated or reconfigured to produce this. Rule: prefer official provider APIs; free pooling is never a production route (`docs/COST_PRINCIPLE.md`, skill `cost-optimisation`).

## How well each fact is verified
- **Read live (read-only Vercel tools):** Gateway model catalogue and prices, provider ZDR and no-training flags, this team's Gateway state (team "Yaqeen": no budgets set, zero Gateway usage in 30 days).
- **Official docs index and search snippets, pages not opened:** Vercel $5 free credit rules, ZDR availability, Gemini free-tier data use. The pages themselves (`vercel.com`, `ai.google.dev`, `kie.ai`) are blocked from this sandbox, so wording and any change after this date are unconfirmed.
- **Not verifiable here:** Higgsfield credit prices, kie.ai anything, Anthropic auto-reload default, Vercel auto top-up. Each is listed below as "check".

## Category 1: Claude development and coding consumption
| Option | Finding |
|---|---|
| Free Claude credits | None found. Anthropic API has no free credits for new accounts (`docs/AI_PROVIDERS.md`). |
| Third-party routers / free-key pools (FreeLLMAPI, apinex.bond, kie.ai, OpenRouter-style free keys) | Not for development of this repo: prompts include code and may include configuration. FreeLLMAPI stays deferred; apinex.bond never opened and must not be run; kie.ai unreadable here. |
| Route coding agent through Vercel AI Gateway to a cheaper open model (Token Pass docs show Claude Code pointed at `zai/glm-5.3`) | Technically documented, but it is a paid Token Pass product (price unverified), changes global Claude settings (needs founder approval), and trades quality. Not recommended now. |
| **What actually saves tokens** | Existing: codebase index, `token-discipline`, Haiku subagents, Advisor off, short handovers, one change at a time. This is the lever; no vendor substitution needed. |

## Category 2: the 15 agents at runtime
Planned load (verified list prices, assumed token sizes): about £0.05 to £1 a month on Haiku 5.5 (`docs/AI_PROVIDERS.md`). That is below the noise floor of any free-tier optimisation.
| Option | Free allowance | Models | Commercial | Privacy | Cost after | Card / auto-billing |
|---|---|---|---|---|---|---|
| **Anthropic direct** (approved $5 credit) | none | Haiku 5.5 $0.10 in / $0.50 out per M | yes | commercial terms; read before any customer data | prepaid, stops at zero | card needed; auto-reload: check and keep off |
| Vercel AI Gateway, Haiku 5.5 via Anthropic | $5 per month, from first request (per Vercel docs snippets); model subset on free tier, **is Haiku in it: unverified** | same price, no token markup (Vercel docs); ZDR and no-training flags true on the provider endpoints | free credit commercial use: not stated | ZDR needs a paid account or purchased credits | provider list price | card contested in forum posts; buying credits ends the free credit; budgets can cap spend (team has none set); auto top-up: check |
| Gemini API free tier | yes, per-model limits | Flash-Lite etc. | not for confidential data | free tier content "used to improve our products" (Google pricing table) | paid tier prepay | rules the free tier out for business data |
| FreeLLMAPI | pooled free tiers | many | provider-terms risk | prompts fan out to many providers | n/a | deferred, never production |
**Recommendation:** use the approved $5 direct Anthropic credit through `generate()`. Keep `generate()` provider-neutral so the Gateway (budgets, fallback, free credit) can be added later without agent changes. Do not chase free tiers for agents: the saving is pennies and the privacy cost is real.

## Category 3: cinematic image and video generation (the real spend)
Live Gateway prices, USD, pay per use, no subscription:
| Model | Price | Example |
|---|---|---|
| Nano Banana 3 / 2.1 (image, `google/gemini-nano-banana-3`) | 1K $0.0336, 2K $0.0504, 4K $0.1134 per image | 100 stills at 1K = $3.36 |
| Veo 3.1 Lite | $0.03 to $0.08 per second | 5 s 1080p silent = $0.25 |
| Wan 2.6 i2v Flash | $0.05 per second at 720p | 5 s = $0.25 |
| Kling 2.6 i2v std | $0.042 per second | 5 s = $0.21 |
| Kling 3.0 i2v std (no audio) | $0.168 per second | 5 s = $0.84 |
| Seedance 2.0 Fast | token-priced ($5.6 per M tokens at 720p) | not estimated |
Notes: "Nano Banana Pro" (the model in the Higgsfield pilot) is not listed under that name in the Gateway catalogue; 2.1 and 3 are. Higgsfield credit costs are not exposed by its read-only connector, so a per-credit comparison is **not possible** until the full connector reports cost. Free allowances for image and video on Gateway or Google: not found; assume none.
| Option | Verdict |
|---|---|
| Higgsfield free 10 credits | Use only for the single approved pilot (max 4 credits), after the five checks in `HIGGSFIELD_PILOT_PLAN.md`. |
| Gateway pay-per-use with a budget cap | Likely cheapest for a handful of hero plates and 3 to 6 short clips (tens of dollars at most, mostly stills). Needs a founder-funded balance and a cap set first. Not started. |
| Deterministic and programmatic motion (CSS, ffmpeg, HyperFrames, Remotion) | First choice for everything that does not need generated imagery: zero marginal cost. |
| Real footage the founder captures (`PHOTOGRAPHY_BRIEF.md`) | Source of truth for products; reduces generation need. |
| kie.ai / third-party resellers | Unverified, not evaluated; reseller risk; Scroll Craft's optional backend only. Do not use. |

## Recommended architecture (safest and cheapest)
1. **Development:** no new vendor. Token discipline, existing tools, Advisor off.
2. **Agents:** `generate()` to Anthropic direct, Haiku 5.5 default, $5 prepaid, caps as maximums. Gateway kept as an optional later swap, not now.
3. **Creative:** deterministic first; Higgsfield free credits for the one pilot; any further generation as pay-per-use with a hard budget cap and per-asset approval; real footage wherever the product appears.
4. **Never:** pooled free keys, unvetted routers, or any free tier that trains on prompts, for anything touching code secrets, customer data or paid-for production work.

## Founder decisions (none urgent)
- Approve a small Gateway balance with a cap only if the pilot proves generated plates are worth it.
- Confirm in the Anthropic console that auto-reload is off; confirm Higgsfield has no payment method or auto top-up before the pilot.
