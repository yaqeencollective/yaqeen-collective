import type { TemplateKind } from "./campaign-emails";

/**
 * Automated customer journeys (pure, tested, OFF by default). A journey is an ordered list of steps; `dueSteps` says which step is due
 * for a person right now. It never sends: every due step becomes a proposal in the approval queue until the founder switches a journey
 * to "auto" (a separate, explicit approval per journey). Marketing steps need recorded consent; nobody suppressed, unsubscribed or
 * recently emailed is ever proposed. Transactional mail (receipts, dispatch) is outside journeys.
 */
export type JourneyKey = "welcome" | "post_purchase" | "winback";
export type JourneyStep = { id: string; afterDays: number; template: TemplateKind; marketing: boolean };
export type Journey = { key: JourneyKey; label: string; trigger: "confirmed_subscriber" | "paid_order" | "inactive"; steps: JourneyStep[] };

export const JOURNEYS: Record<JourneyKey, Journey> = {
  welcome: { key: "welcome", label: "Welcome", trigger: "confirmed_subscriber", steps: [{ id: "welcome-1", afterDays: 0, template: "welcome", marketing: true }] },
  post_purchase: { key: "post_purchase", label: "After a purchase", trigger: "paid_order", steps: [
    { id: "pp-review", afterDays: 12, template: "review_request", marketing: false },
    { id: "pp-thanks", afterDays: 30, template: "retention", marketing: true },
  ] },
  winback: { key: "winback", label: "Win-back", trigger: "inactive", steps: [{ id: "wb-1", afterDays: 120, template: "reactivation", marketing: true }] },
};

export type JourneyMode = "off" | "propose" | "auto";
export type JourneyConfig = Partial<Record<JourneyKey, JourneyMode>> & { minGapDays?: number; maxPerWeek?: number };
export const DEFAULT_JOURNEY_CONFIG: Required<JourneyConfig> = { welcome: "off", post_purchase: "off", winback: "off", minGapDays: 3, maxPerWeek: 2 };
export function parseJourneyConfig(raw: unknown): Required<JourneyConfig> {
  const b = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>; const D = DEFAULT_JOURNEY_CONFIG;
  const mode = (v: unknown): JourneyMode => (v === "propose" || v === "auto" ? v : "off");
  const num = (v: unknown, d: number, lo: number, hi: number) => (typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : d);
  return { welcome: mode(b.welcome), post_purchase: mode(b.post_purchase), winback: mode(b.winback), minGapDays: num(b.minGapDays, D.minGapDays, 0, 30), maxPerWeek: num(b.maxPerWeek, D.maxPerWeek, 1, 7) };
}

export type Person = {
  email: string; consent: boolean; unsubscribed: boolean; suppressed: boolean;
  /** When the journey's trigger happened (confirmation, paid order, or last activity). */
  triggerAt: string | null;
  /** Journey step ids already proposed or sent to this person. */
  done: string[];
  /** ISO times of marketing/journey emails already sent to this person. */
  recentSends: string[];
  /** Win-back only: any order or click since this time cancels it. */
  activeSince?: string | null;
};
export type Due = { journey: JourneyKey; stepId: string; template: TemplateKind; mode: JourneyMode };

export function dueSteps(key: JourneyKey, p: Person, cfg: Required<JourneyConfig>, now: Date): Due[] {
  const mode = cfg[key]; if (mode === "off") return [];
  if (p.unsubscribed || p.suppressed || !p.triggerAt) return [];
  const j = JOURNEYS[key]; const t = new Date(p.triggerAt).getTime(); if (!Number.isFinite(t)) return [];
  const day = 86_400_000; const sends = p.recentSends.map((s) => new Date(s).getTime()).filter(Number.isFinite);
  if (sends.some((s) => now.getTime() - s < cfg.minGapDays * day)) return [];
  if (sends.filter((s) => now.getTime() - s < 7 * day).length >= cfg.maxPerWeek) return [];
  if (key === "winback" && p.activeSince && new Date(p.activeSince).getTime() > t) return [];
  const out: Due[] = [];
  for (const s of j.steps) {
    if (p.done.includes(s.id)) continue;
    if (now.getTime() < t + s.afterDays * day) break;      // steps run in order
    if (s.marketing && !p.consent) continue;
    out.push({ journey: key, stepId: s.id, template: s.template, mode });
    break;                                                 // at most one step per person per run
  }
  return out;
}
