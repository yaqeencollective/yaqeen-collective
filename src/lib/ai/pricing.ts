/**
 * Model prices and cost estimation. Pure.
 *
 * Only prices that were read from the provider's own published page are listed, with the date they were read. A model that is not
 * listed cannot be called: we never guess a price, because the spend guard is only as honest as the estimate it is given.
 * OpenAI, Google and others are deliberately absent: their pricing pages could not be read from the build environment (see docs/AI_PROVIDERS.md).
 */
export type ModelPrice = {
  provider: "anthropic";
  model: string;
  /** USD per million tokens. */
  inUsd: number; outUsd: number;
  /** Above this many prompt tokens a higher rate applies (Haiku 5.5). */
  longPromptTokens?: number; longInUsd?: number; longOutUsd?: number;
  contextTokens: number;
  tier: "fast" | "standard" | "premium";
  readOn: string; source: string;
};

const SOURCE = "https://platform.claude.com/docs/en/about-claude/pricing";
export const PRICES: ModelPrice[] = [
  { provider: "anthropic", model: "claude-haiku-5-5", inUsd: 0.10, outUsd: 0.50, longPromptTokens: 100_000, longInUsd: 0.50, longOutUsd: 2.50, contextTokens: 200_000, tier: "fast", readOn: "2026-12-08", source: SOURCE },
  { provider: "anthropic", model: "claude-sonnet-5-5", inUsd: 2, outUsd: 10, contextTokens: 200_000, tier: "standard", readOn: "2026-12-08", source: SOURCE },
  { provider: "anthropic", model: "claude-opus-5-5", inUsd: 4, outUsd: 20, contextTokens: 200_000, tier: "premium", readOn: "2026-12-08", source: SOURCE },
];

/**
 * US dollars to pounds. Providers bill in USD, our caps are in pence. This is a deliberately HIGH assumption (more pence per dollar
 * than recent rates), so an estimate is never lower than the real charge because of the exchange rate. Change it in code, with a date.
 */
export const USD_TO_GBP = 0.85;
/** Tokens per character used to size a prompt before it is sent. 1 token per 2.5 characters over-counts typical English, on purpose. */
export const CHARS_PER_TOKEN = 2.5;

export function priceOf(model: string): ModelPrice | null { return PRICES.find((p) => p.model === model) ?? null; }
export function defaultModelForTier(tier: ModelPrice["tier"]): string { return (PRICES.find((p) => p.tier === tier) ?? PRICES[0]).model; }

export function estimateTokens(text: string): number { return Math.ceil(text.length / CHARS_PER_TOKEN); }

/** Cost in whole pence, rounded UP, for a request of the given size. Zero tokens still costs at least nothing; any use costs at least 1p. */
export function costPence(model: string, inputTokens: number, outputTokens: number): number {
  const p = priceOf(model);
  if (!p) throw new Error(`No verified price for model ${model}`);
  const long = p.longPromptTokens !== undefined && inputTokens > p.longPromptTokens;
  const inRate = long ? p.longInUsd ?? p.inUsd : p.inUsd;
  const outRate = long ? p.longOutUsd ?? p.outUsd : p.outUsd;
  const usd = (inputTokens * inRate + outputTokens * outRate) / 1_000_000;
  if (inputTokens + outputTokens === 0) return 0;
  return Math.max(1, Math.ceil(usd * USD_TO_GBP * 100));
}

/** Worst case before sending: the whole prompt, and the model using every output token it is allowed. */
export function reserveFor(model: string, promptChars: number, maxOutputTokens: number): { inputTokens: number; outputTokens: number; pence: number } {
  const inputTokens = Math.ceil(promptChars / CHARS_PER_TOKEN);
  return { inputTokens, outputTokens: maxOutputTokens, pence: costPence(model, inputTokens, maxOutputTokens) };
}
