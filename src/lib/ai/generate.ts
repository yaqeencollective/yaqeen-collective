import { BRAND_VOICE } from "../brand-voice";
import type { AdminDb } from "../admin-route";
import { agentDef, AGENTS } from "../agents/registry";
import { costPence, defaultModelForTier, priceOf, reserveFor } from "./pricing";
import { parseJsonReply, validate, type Schema } from "./schema";
import { UNTRUSTED_PREAMBLE, wrapUntrusted } from "./untrusted";

/**
 * The one door to a language model. Every model call in the product goes through `generate`.
 *
 * Order of events, and why:
 *  1. Checks that cost nothing: the agent exists, the model is allowed for it, a key is configured (server environment only).
 *  2. RESERVE: the worst-case cost (whole prompt + every output token allowed) is inserted into `ai_usage`. The database guard
 *     (migration 017, advisory-lock serialised) refuses the insert if ANY cap would be passed: global, daily, agent, per run, provider,
 *     emergency pause. No reservation, no call. Concurrent calls cannot both squeeze under a cap.
 *  3. CALL the provider with a timeout. Retries only for 429/5xx/connection errors, with backoff, reusing the same reservation.
 *     A timeout is NOT retried and keeps its reservation (the provider may still bill it).
 *  4. RECONCILE: the reservation is rewritten to the real cost. A definite provider rejection (4xx) refunds it to zero.
 *  5. Fallback to another allowed model only after the first fails outright, with its own reservation, so it cannot exceed any cap.
 * The API key is read from the environment here and nowhere else; it is never logged, returned or stored.
 */
export type GenerateRequest = {
  agentKey: string;
  runId?: string | null;
  workflow: string;
  system: string;
  user: string;
  /** Outside content, wrapped as untrusted data. */
  untrusted?: { label: string; text: string }[];
  schema?: Schema;
  maxOutputTokens?: number;
  /** Overrides the agent's default model; must be in the agent's allowed list. */
  model?: string;
  /** Tried, in order, only if the primary fails outright. Each must be allowed. */
  fallbackModels?: string[];
  /** How hard the model may think. Thinking tokens count against the output limit, so structured workflows ask for "low". */
  effort?: "low" | "medium" | "high";
  /** The schema shown to the model in the prompt, when it should state tighter limits than the widened one used to check the reply. */
  promptSchema?: Schema;
  /** The schema the provider is held to while writing (it may be stricter than the check we apply to the reply, e.g. requiring an optional section). */
  apiSchema?: Schema;
  /** Internal: set on the single bounded repair attempt. Never set by callers. */
  _repair?: number;
};

export type Usage = { model: string; inputTokens: number; outputTokens: number; costPence: number; reservedPence: number; attempts: number };
export type GenerateResult =
  | { ok: true; data: unknown; text: string; usage: Usage }
  | { ok: false; reason: GenerateFailure; message: string; usage?: Usage };
export type GenerateFailure = "truncated" | "refused" | "not_connected" | "unknown_agent" | "not_allowed" | "paused" | "budget" | "request_limit" | "provider_error" | "timeout" | "invalid_output" | "bad_request";

export type ProviderRequest = { model: string; system: string; user: string; maxOutputTokens: number; signal: AbortSignal; apiKey: string; schema?: Schema; effort?: "low" | "medium" | "high" };
export type ProviderReply = { ok: true; text: string; inputTokens: number; outputTokens: number; stopReason?: string; mode?: "structured" | "plain" } | { ok: false; status: number | null; retryable: boolean; message: string };
export type ProviderCall = (r: ProviderRequest) => Promise<ProviderReply>;

export type GenerateDeps = {
  env?: Record<string, string | undefined>;
  fetchImpl?: typeof fetch;
  /** Replaces the network call (tests). */
  provider?: ProviderCall;
  sleep?: (ms: number) => Promise<void>;
  timeoutMs?: number;
  maxRetries?: number;
};

const DEFAULT_MAX_OUT = 1500;
const HARD_MAX_OUT = 10_000;
const MAX_PROMPT_CHARS = 60_000;

// ───────────────────────────────────────────────────────────────────────── Anthropic adapter

/**
 * The schema we send to the provider: types, properties, required, enums and items only. Length and count limits are not sent (the provider's grammar
 * does not need them and may reject them); they are still enforced here, on our side, against the full schema after the reply arrives.
 */
export function toApiSchema(sc: Schema): Record<string, unknown> {
  const out: Record<string, unknown> = { type: sc.type };
  if (sc.enum) out.enum = sc.enum;
  if (sc.type === "object") { out.properties = Object.fromEntries(Object.entries(sc.properties ?? {}).map(([k, v]) => [k, toApiSchema(v)])); out.required = sc.required ?? []; out.additionalProperties = false; }
  if (sc.type === "array" && sc.items) out.items = toApiSchema(sc.items);
  return out;
}

export const anthropicCall = (fetchImpl: typeof fetch = fetch): ProviderCall => async (r) => {
  let res: Response;
  let mode: "structured" | "plain" = "plain";
  const post = (withOutputConfig: boolean) => fetchImpl("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": r.apiKey, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({ model: r.model, max_tokens: r.maxOutputTokens, system: r.system, messages: [{ role: "user", content: r.user }],
      ...(withOutputConfig && (r.schema || r.effort) ? { output_config: { ...(r.effort ? { effort: r.effort } : {}), ...(r.schema ? { format: { type: "json_schema", schema: toApiSchema(r.schema) } } : {}) } } : {}) }),
    signal: r.signal,
  });
  try {
    res = await post(true); mode = r.schema ? "structured" : "plain";
    // A 400 means the provider rejected the request shape (nothing was billed). Try once more in plain mode, with the same local validation afterwards.
    if (res.status === 400 && (r.schema || r.effort)) { res = await post(false); mode = "plain"; }
  } catch (e) {
    if ((e as Error).name === "AbortError") return { ok: false, status: null, retryable: false, message: "timeout" };
    return { ok: false, status: null, retryable: true, message: "connection error" };
  }
  if (!res.ok) {
    // The body of an error can echo request text; keep only the status and the provider's short error type.
    let kind = "";
    try { kind = String(((await res.json()) as { error?: { type?: string } }).error?.type ?? "").slice(0, 60); } catch { /* ignore */ }
    return { ok: false, status: res.status, retryable: res.status === 429 || res.status >= 500, message: `provider ${res.status}${kind ? ` ${kind}` : ""}` };
  }
  try {
    const j = (await res.json()) as { content?: { type: string; text?: string }[]; stop_reason?: string; usage?: { input_tokens?: number; output_tokens?: number } };
    const text = (j.content ?? []).filter((c) => c.type === "text").map((c) => c.text ?? "").join("");
    return { ok: true, text, inputTokens: j.usage?.input_tokens ?? 0, outputTokens: j.usage?.output_tokens ?? 0, stopReason: j.stop_reason, mode };
  } catch {
    return { ok: false, status: res.status, retryable: false, message: "unreadable reply" };
  }
};

// ───────────────────────────────────────────────────────────────────────── helpers

const guardReason = (msg: string): GenerateFailure => (/emergency|not active/i.test(msg) ? "paused" : "budget");
const GUARD_MESSAGES: [RegExp, string][] = [
  [/emergency pause/i, "The AI emergency pause is on."],
  [/emergency-stopped/i, "This agent is emergency-stopped."],
  [/not active/i, "This agent is paused."],
  [/overall/i, "The overall AI spending limit would be passed."],
  [/provider cap/i, "The provider spending limit would be passed."],
  [/run reached/i, "This run's cost limit would be passed."],
  [/daily/i, "The daily AI spending limit would be passed."],
  [/agent/i, "This agent's spending limit would be passed."],
];
const friendly = (msg: string) => GUARD_MESSAGES.find(([r]) => r.test(msg))?.[1] ?? "The spending guard refused this request.";

export function providerKey(env: Record<string, string | undefined> = process.env): string | null {
  const k = env.ANTHROPIC_API_KEY?.trim();
  return k && k.length >= 20 ? k : null;
}

/** Connected only when an authorised request has actually succeeded: a key in the environment is "added", not "connected". */
export async function providerStatus(db: AdminDb, env: Record<string, string | undefined> = process.env): Promise<{ keyPresent: boolean; connected: boolean; lastSuccess: string | null }> {
  const keyPresent = providerKey(env) !== null;
  const { data } = await db.from("ai_usage").select("occurred_at").eq("provider", "anthropic").eq("kind", "model").gt("actual_cost_pence", 0).order("occurred_at", { ascending: false }).limit(1);
  const last = (data?.[0]?.occurred_at as string | undefined) ?? null;
  return { keyPresent, connected: keyPresent && last !== null, lastSuccess: last };
}

export function buildPrompts(req: Pick<GenerateRequest, "system" | "user" | "untrusted" | "schema" | "promptSchema">) {
  const parts = [req.system.trim(), BRAND_VOICE];
  if (req.untrusted?.length) parts.push(UNTRUSTED_PREAMBLE);
  if (req.schema) parts.push("Reply with ONE JSON object only, no prose and no code fence, that matches this JSON schema:\n" + JSON.stringify(req.promptSchema ?? req.schema));
  const user = [req.user.trim(), ...(req.untrusted ?? []).map((u) => wrapUntrusted(u.label, u.text))].join("\n\n");
  return { system: parts.join("\n\n"), user };
}

// ───────────────────────────────────────────────────────────────────────── generate

export async function generate(db: AdminDb, req: GenerateRequest, deps: GenerateDeps = {}): Promise<GenerateResult> {
  const env = deps.env ?? process.env;
  const def = agentDef(req.agentKey);
  if (!def || def.engine !== "model") return { ok: false, reason: "unknown_agent", message: "That agent does not use an AI model." };
  if (!def.workflows.includes(req.workflow)) return { ok: false, reason: "bad_request", message: "Unknown workflow for this agent." };

  const { data: agent } = await db.from("ai_agents").select("key,status,emergency_stopped,allowed_models,max_requests_per_run").eq("key", req.agentKey).maybeSingle();
  if (!agent) return { ok: false, reason: "unknown_agent", message: "Unknown agent." };
  if (agent.status !== "active" || agent.emergency_stopped) return { ok: false, reason: "paused", message: agent.emergency_stopped ? "This agent is emergency-stopped." : "This agent is paused." };

  const allowed: string[] = (agent.allowed_models as string[] | null) ?? [];
  const primary = req.model ?? defaultModelForTier(def.tier === "standard" ? "standard" : "fast");
  const candidates = [primary, ...(req.fallbackModels ?? [])].filter((m, i, a) => a.indexOf(m) === i);
  for (const m of candidates) {
    if (!priceOf(m)) return { ok: false, reason: "not_allowed", message: `No verified price for ${m}; it cannot be used.` };
    if (!allowed.includes(m)) return { ok: false, reason: "not_allowed", message: `${m} is not on this agent's allowed list.` };
  }

  const key = providerKey(env);
  if (!key) return { ok: false, reason: "not_connected", message: "No AI provider is connected. Nothing was sent and nothing was spent." };

  const { system, user } = buildPrompts(req);
  if (system.length + user.length > MAX_PROMPT_CHARS) return { ok: false, reason: "bad_request", message: "The request is too large." };
  const maxOut = Math.min(Math.max(req.maxOutputTokens ?? DEFAULT_MAX_OUT, 16), HARD_MAX_OUT);

  if (req.runId) {
    const { count } = await db.from("ai_usage").select("id", { count: "exact", head: true }).eq("run_id", req.runId).eq("kind", "model");
    if ((count ?? 0) >= (agent.max_requests_per_run ?? 5)) return { ok: false, reason: "request_limit", message: "This run has reached its request limit." };
  }

  const call = deps.provider ?? anthropicCall(deps.fetchImpl);
  const sleep = deps.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const maxRetries = deps.maxRetries ?? 2;
  let lastFailure: GenerateResult | null = null;

  for (const model of candidates) {
    // 2. Reserve the worst case through the guard.
    const est = reserveFor(model, system.length + user.length, maxOut);
    const { data: row, error: gErr } = await db.from("ai_usage").insert({
      agent_key: req.agentKey, run_id: req.runId ?? null, provider: "anthropic", model, kind: "model", calls: 1,
      input_tokens: est.inputTokens, output_tokens: est.outputTokens, cost_pence: est.pence,
    }).select("id").single();
    if (gErr || !row) {
      const msg = String((gErr as { message?: string } | null)?.message ?? "");
      // A refusal from the guard ends the whole request: a fallback model must not be used to get round a cap.
      return { ok: false, reason: guardReason(msg), message: friendly(msg) };
    }
    const reserved = est.pence;

    // 3. Call with timeout; retry only transient failures, reusing the reservation.
    let reply: ProviderReply = { ok: false, status: null, retryable: false, message: "not attempted" };
    let attempts = 0;
    for (let i = 0; i <= maxRetries; i++) {
      attempts++;
      const ctl = new AbortController();
      const timer = setTimeout(() => ctl.abort(), deps.timeoutMs ?? 45_000);
      try { reply = await call({ model, system, user, maxOutputTokens: maxOut, signal: ctl.signal, apiKey: key, schema: req.apiSchema ?? req.schema, effort: req.effort }); }
      catch { reply = { ok: false, status: null, retryable: true, message: "connection error" }; }
      finally { clearTimeout(timer); }
      if (reply.ok || !reply.retryable || i === maxRetries) break;
      await sleep(Math.min(8000, 500 * 2 ** i));
    }

    if (!reply.ok) {
      const timedOut = reply.message === "timeout";
      // 4. Anything that failed before a reply (rejection, 429, 5xx, connection error) was not billed: release the reservation.
      // A timeout may still be billed by the provider, so it keeps its reservation.
      if (!timedOut) await db.from("ai_usage").update({ cost_pence: 0, actual_cost_pence: 0, input_tokens: 0, output_tokens: 0 }).eq("id", row.id);
      lastFailure = { ok: false, reason: timedOut ? "timeout" : "provider_error", message: timedOut ? "The model did not answer in time." : "The AI provider could not complete the request.", usage: { model, inputTokens: 0, outputTokens: 0, costPence: timedOut ? reserved : 0, reservedPence: reserved, attempts } };
      // Fallback only on a provider failure, never on an auth/validation rejection (it would fail the same way).
      if (!timedOut && (reply.status === null || reply.status === 429 || reply.status >= 500)) continue;
      return lastFailure;
    }

    // 4. Reconcile to the real cost.
    const actual = costPence(model, reply.inputTokens, reply.outputTokens);
    await db.from("ai_usage").update({ input_tokens: reply.inputTokens, output_tokens: reply.outputTokens, cost_pence: actual, actual_cost_pence: actual }).eq("id", row.id);
    const usage: Usage = { model, inputTokens: reply.inputTokens, outputTokens: reply.outputTokens, costPence: actual, reservedPence: reserved, attempts };

    // The provider says why it stopped. A reply cut off at the output limit is incomplete by definition: it is a failure, whatever it looks like.
    const diag = `stop reason ${reply.stopReason ?? "unknown"}, ${reply.outputTokens} of ${maxOut} output tokens, ${reply.mode ?? "plain"} mode`;
    if (reply.stopReason === "max_tokens") return { ok: false, reason: "truncated", message: `The reply was cut off at the output limit (${diag}). Nothing was saved. It was billed for the tokens used.`, usage };
    if (reply.stopReason === "refusal") return { ok: false, reason: "refused", message: `The model declined to answer (${diag}). Nothing was saved.`, usage };
    if (!req.schema) return { ok: true, data: reply.text, text: reply.text, usage };
    const parsed = parseJsonReply(reply.text);
    const errs = parsed === null ? ["not JSON"] : validate(req.schema, parsed);
    if (errs.length) {
      // One bounded repair: asked once, under the same caps and request limit, only for a complete reply that did not fit. Never for a truncated one.
      if (!req._repair) {
        const again = await generate(db, { ...req, _repair: 1, user: `${req.user}\n\nYour previous reply could not be used (${errs.slice(0, 2).join("; ")}). Reply again with ONLY the JSON object that matches the schema, with no text before or after it.` }, deps);
        if (again.ok) return { ...again, usage: { ...again.usage, inputTokens: again.usage.inputTokens + usage.inputTokens, outputTokens: again.usage.outputTokens + usage.outputTokens, costPence: again.usage.costPence + usage.costPence, attempts: again.usage.attempts + usage.attempts } };
        return { ...again, message: `${again.message} (the first reply also failed: ${errs.slice(0, 2).join("; ")}; ${diag})` };
      }
      return { ok: false, reason: "invalid_output", message: `The model's reply did not match the required shape (${errs.slice(0, 3).join("; ")}; ${diag}).`, usage };
    }
    return { ok: true, data: parsed, text: reply.text, usage };
  }
  return lastFailure ?? { ok: false, reason: "provider_error", message: "The request could not be completed." };
}

/** What one call could cost at most: used before offering a workflow. */
export function maxCostPence(model: string, promptChars: number, maxOutputTokens: number): number {
  return reserveFor(model, promptChars, maxOutputTokens).pence;
}

export const MODEL_AGENT_KEYS = AGENTS.filter((a) => a.engine === "model").map((a) => a.key);
