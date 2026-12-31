/**
 * Automation Controls (pure, unit-tested). The founder approves the operating rules ONCE; every automated marketing send re-checks them at send time.
 * Permission levels: GREEN runs freely (research, reports, drafts), AMBER runs only inside these approved rules, RED always needs the founder (money, stock, prices, discounts, contracts, unverified religious claims).
 * Nothing in this file sends anything. `marketingDecision` answers "may this one email go to this one person right now, and why not".
 */
export type Level = "green" | "amber" | "red";
export const LEVELS: Record<string, Level> = {
  research: "green", analysis: "green", reporting: "green", content_draft: "green", supplier_comparison: "green", stock_monitoring: "green", recommendations: "green", dashboard: "green",
  marketing_email: "amber", welcome_journey: "amber", retention_campaign: "amber", restock_notification: "amber", early_access_message: "amber", approved_promotion: "amber", content_schedule: "amber",
  spend_money: "red", buy_stock: "red", change_price: "red", create_discount: "red", raise_ad_budget: "red", sign_contract: "red", agree_commission: "red", unverified_religious_claim: "red", new_subscription: "red",
};
export const levelOf = (action: string): Level => LEVELS[action] ?? "red";   // anything unknown is RED

export type AutomationConfig = {
  /** Emergency stop for every commercial automation. */
  paused: boolean;
  /** Set when the founder approves the rules below. Automations of the AMBER level never run while this is null. */
  approvedAt: string | null;
  approvedBy: string | null;
  rulesVersion: number;
  agents: Record<string, boolean>;       // per agent key
  journeys: Record<string, boolean>;     // per journey key
  maxPromoPerWeek: number;               // per subscriber, across every journey and campaign
  minGapDays: number;                    // between any two promotional emails to one person
  approvedAudiences: string[];           // only "confirmed_subscribers" until the founder verifies another audience
  approvedCategories: string[];          // campaign categories allowed to run automatically
  dailyEmailCap: number;                 // total promotional sends per day, a deliberately small start
  spendLimitPence: number;               // monthly ceiling for any automated spend (agents' model usage is capped separately)
};
export const DEFAULT_AUTOMATION: AutomationConfig = {
  paused: false, approvedAt: null, approvedBy: null, rulesVersion: 1, agents: {}, journeys: {},
  maxPromoPerWeek: 2, minGapDays: 3, approvedAudiences: ["confirmed_subscribers"], approvedCategories: ["welcome", "restock", "early_access", "newsletter"],
  dailyEmailCap: 50, spendLimitPence: 0,
};
const int = (v: unknown, d: number, min: number, max: number) => (typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : d);
const bools = (v: unknown) => Object.fromEntries(Object.entries(v && typeof v === "object" ? (v as Record<string, unknown>) : {}).filter(([k]) => /^[a-z0-9_]{1,40}$/.test(k)).map(([k, x]) => [k, x === true]));
const strs = (v: unknown, d: string[]) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && /^[a-z0-9_]{1,40}$/.test(x)).slice(0, 30) : d);
/** Accepts anything and returns a safe config; unknown or malformed input falls back to the conservative default. Spend can never be raised above £50 a month here. */
export function parseAutomation(raw: unknown): AutomationConfig {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const aud = strs(o.approvedAudiences, DEFAULT_AUTOMATION.approvedAudiences);
  return {
    paused: o.paused === true, approvedAt: typeof o.approvedAt === "string" ? o.approvedAt : null, approvedBy: typeof o.approvedBy === "string" ? o.approvedBy.slice(0, 80) : null,
    rulesVersion: int(o.rulesVersion, 1, 1, 9999), agents: bools(o.agents), journeys: bools(o.journeys),
    maxPromoPerWeek: int(o.maxPromoPerWeek, 2, 0, 7), minGapDays: int(o.minGapDays, 3, 0, 30), approvedAudiences: aud.length ? aud : DEFAULT_AUTOMATION.approvedAudiences,
    approvedCategories: strs(o.approvedCategories, DEFAULT_AUTOMATION.approvedCategories), dailyEmailCap: int(o.dailyEmailCap, 50, 0, 2000), spendLimitPence: int(o.spendLimitPence, 0, 0, 5000),
  };
}

export type Recipient = { email: string; status: string | null; confirmedAt: string | null; unsubscribedAt: string | null; test?: boolean };
export type SendRecord = { toEmail: string; at: string };
export type Candidate = { journey: string; category: string; recipient: Recipient; productAvailable?: boolean; hasUnapprovedDiscount?: boolean; hadPurchaseSince?: boolean };
export type Decision = { ok: boolean; reason: string };
const DAY = 86_400_000;
/** May this promotional email go to this person now? Every refusal names the rule, so the dashboard can show why nothing was sent. */
export function marketingDecision(cfg: AutomationConfig, c: Candidate, recent: SendRecord[], now: Date, sentToday = 0): Decision {
  const no = (reason: string): Decision => ({ ok: false, reason });
  if (cfg.paused) return no("Emergency stop is on");
  if (!cfg.approvedAt) return no("The automation rules have not been approved yet");
  if (cfg.journeys[c.journey] !== true) return no(`The ${c.journey} journey is switched off`);
  if (!cfg.approvedCategories.includes(c.category)) return no(`Category ${c.category} is not approved for automatic sending`);
  if (!cfg.approvedAudiences.includes("confirmed_subscribers")) return no("Confirmed subscribers are not an approved audience");
  const r = c.recipient;
  if (r.test) return no("Test or founder address");
  if (r.status !== "subscribed" || !r.confirmedAt || r.unsubscribedAt) return no("Not a confirmed, subscribed marketing contact");
  if (c.productAvailable === false) return no("The product is not available");
  if (c.hasUnapprovedDiscount) return no("Contains a discount that has not been approved");
  if (c.hadPurchaseSince) return no("Bought recently, so promotional follow-up is suppressed");
  if (sentToday >= cfg.dailyEmailCap) return no("Daily send cap reached");
  const mine = recent.filter((s) => s.toEmail === r.email).map((s) => Date.parse(s.at)).filter((t) => Number.isFinite(t));
  if (mine.filter((t) => now.getTime() - t < 7 * DAY).length >= cfg.maxPromoPerWeek) return no(`Already received ${cfg.maxPromoPerWeek} promotional emails in 7 days`);
  if (mine.some((t) => now.getTime() - t < cfg.minGapDays * DAY)) return no(`A promotional email was sent within ${cfg.minGapDays} days`);
  return { ok: true, reason: "Allowed by the approved rules" };
}
/** Agents: only run when not paused and not individually switched off. Amber work also needs the approved rules. */
export function agentMayRun(cfg: AutomationConfig, agentKey: string, level: Level): Decision {
  if (level === "red") return { ok: false, reason: "RED actions always need the founder" };
  if (cfg.paused && level === "amber") return { ok: false, reason: "Emergency stop is on" };
  if (cfg.agents[agentKey] === false) return { ok: false, reason: "Agent switched off" };
  if (level === "amber" && !cfg.approvedAt) return { ok: false, reason: "Rules not approved yet" };
  return { ok: true, reason: "Allowed" };
}
