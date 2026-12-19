import { agentDef } from "./registry";
import { priceOf } from "../ai/pricing";

/** Validated operations for the agents screen. Pure. Every limit has a deliberate ceiling; raise it in code, not by accident. */
export const MAX_MONTHLY_PENCE = 20_000; // overall monthly ceiling
export const MAX_DAILY_PENCE = 5_000;    // overall daily ceiling
export const MAX_RUN_PENCE = 1_000;      // ceiling for one run

export type AgentOp =
  | { op: "global_caps"; monthlyPence: number; dailyPence: number }
  | { op: "emergency_pause"; on: boolean }
  | { op: "provider_cap"; provider: "anthropic"; pence: number | null }
  | { op: "agent_controls"; key: string; autonomy?: number; monthlyPence?: number; dailyPence?: number; perRunPence?: number | null; maxRequests?: number; allowedModels?: string[]; status?: "active" | "paused" }
  | { op: "agent_stop"; key: string; on: boolean }
  | { op: "approve"; id: string; hash: string }
  | { op: "reject"; id: string }
  | { op: "revise"; id: string; note: string }
  | { op: "edit"; id: string; action: Record<string, unknown> }
  | { op: "batch"; items: { id: string; hash: string }[] }
  | { op: "executed"; id: string }
  | { op: "run_now"; key: string; workflow?: string }
  | { op: "connection_test"; key: string }
  | { op: "develop_brief"; id: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const HASH = /^[0-9a-f]{64}$/;
const gbp = (pence: number) => `£${pence / 100}`;
const int = (v: unknown, lo: number, hi: number): v is number => typeof v === "number" && Number.isInteger(v) && v >= lo && v <= hi;
type R = { ok: true; value: AgentOp } | { ok: false; error: string };
const no = (error: string): R => ({ ok: false, error });

export function parseAgentOp(raw: unknown): R {
  const b = raw as Record<string, unknown> | null;
  if (!b || typeof b !== "object") return no("Invalid request.");
  const key = typeof b.key === "string" ? b.key : "";
  const known = () => Boolean(agentDef(key));
  switch (b.op) {
    case "global_caps":
      if (!int(b.monthlyPence, 0, MAX_MONTHLY_PENCE)) return no(`The monthly limit must be between £0 and ${gbp(MAX_MONTHLY_PENCE)}.`);
      if (!int(b.dailyPence, 0, MAX_DAILY_PENCE)) return no(`The daily limit must be between £0 and ${gbp(MAX_DAILY_PENCE)}.`);
      if ((b.dailyPence as number) > (b.monthlyPence as number)) return no("The daily limit cannot be higher than the monthly limit.");
      return { ok: true, value: { op: "global_caps", monthlyPence: b.monthlyPence as number, dailyPence: b.dailyPence as number } };
    case "emergency_pause":
      return typeof b.on === "boolean" ? { ok: true, value: { op: "emergency_pause", on: b.on } } : no("Choose on or off.");
    case "provider_cap":
      if (b.provider !== "anthropic") return no("Unknown provider.");
      if (b.pence !== null && !int(b.pence, 0, MAX_MONTHLY_PENCE)) return no(`The provider limit must be between £0 and ${gbp(MAX_MONTHLY_PENCE)}, or empty for none.`);
      return { ok: true, value: { op: "provider_cap", provider: "anthropic", pence: b.pence as number | null } };
    case "agent_controls": {
      if (!known()) return no("Unknown agent.");
      const d = agentDef(key)!; const v: Extract<AgentOp, { op: "agent_controls" }> = { op: "agent_controls", key };
      if (b.autonomy !== undefined) { if (!int(b.autonomy, 0, d.maxAutonomy)) return no(`This agent can be set to level ${d.maxAutonomy} at most.`); v.autonomy = b.autonomy; }
      if (b.monthlyPence !== undefined) { if (!int(b.monthlyPence, 0, MAX_MONTHLY_PENCE)) return no(`The agent's monthly limit must be between £0 and ${gbp(MAX_MONTHLY_PENCE)}.`); v.monthlyPence = b.monthlyPence; }
      if (b.dailyPence !== undefined) { if (!int(b.dailyPence, 0, MAX_DAILY_PENCE)) return no(`The agent's daily limit must be between £0 and ${gbp(MAX_DAILY_PENCE)}.`); v.dailyPence = b.dailyPence; }
      if (b.perRunPence !== undefined) { if (b.perRunPence !== null && !int(b.perRunPence, 0, MAX_RUN_PENCE)) return no(`The per-run limit must be between £0 and ${gbp(MAX_RUN_PENCE)}.`); v.perRunPence = b.perRunPence as number | null; }
      if (b.maxRequests !== undefined) { if (!int(b.maxRequests, 1, 20)) return no("Requests per run must be between 1 and 20."); v.maxRequests = b.maxRequests; }
      if (b.allowedModels !== undefined) {
        if (!Array.isArray(b.allowedModels) || b.allowedModels.length > 5 || !b.allowedModels.every((m) => typeof m === "string" && priceOf(m))) return no("Only models with a verified price can be allowed.");
        v.allowedModels = [...new Set(b.allowedModels as string[])];
      }
      if (b.status !== undefined) { if (b.status !== "active" && b.status !== "paused") return no("Status must be active or paused."); v.status = b.status; }
      const changed = Object.keys(v).length > 2;
      if (!changed) return no("Nothing to change.");
      if (v.dailyPence !== undefined && v.monthlyPence !== undefined && v.dailyPence > v.monthlyPence) return no("The daily limit cannot be higher than the monthly limit.");
      return { ok: true, value: v };
    }
    case "agent_stop":
      return known() && typeof b.on === "boolean" ? { ok: true, value: { op: "agent_stop", key, on: b.on } } : no("Unknown agent.");
    case "approve":
      return typeof b.id === "string" && UUID.test(b.id) && typeof b.hash === "string" && HASH.test(b.hash) ? { ok: true, value: { op: "approve", id: b.id, hash: b.hash } } : no("Missing the reviewed action.");
    case "reject":
    case "executed":
      return typeof b.id === "string" && UUID.test(b.id) ? { ok: true, value: { op: b.op, id: b.id } as AgentOp } : no("Unknown item.");
    case "revise":
      if (typeof b.id !== "string" || !UUID.test(b.id)) return no("Unknown item.");
      return typeof b.note === "string" && b.note.trim().length >= 3 && b.note.length <= 500 ? { ok: true, value: { op: "revise", id: b.id, note: b.note.trim() } } : no("Say what should change (3 to 500 characters).");
    case "edit":
      if (typeof b.id !== "string" || !UUID.test(b.id)) return no("Unknown item.");
      return b.action && typeof b.action === "object" && !Array.isArray(b.action) && JSON.stringify(b.action).length <= 20_000 ? { ok: true, value: { op: "edit", id: b.id, action: b.action as Record<string, unknown> } } : no("Invalid edit.");
    case "batch":
      if (!Array.isArray(b.items) || b.items.length < 1 || b.items.length > 50) return no("Choose between 1 and 50 items.");
      if (!b.items.every((i) => i && typeof i.id === "string" && UUID.test(i.id) && typeof i.hash === "string" && HASH.test(i.hash))) return no("Missing the reviewed action for an item.");
      return { ok: true, value: { op: "batch", items: (b.items as { id: string; hash: string }[]).map((i) => ({ id: i.id, hash: i.hash })) } };
    case "run_now": {
      if (!known()) return no("Unknown agent.");
      if (b.workflow !== undefined && (typeof b.workflow !== "string" || !agentDef(key)!.workflows.includes(b.workflow))) return no("Unknown workflow.");
      return { ok: true, value: { op: "run_now", key, ...(b.workflow !== undefined && { workflow: b.workflow as string }) } };
    }
    case "connection_test": {
      if (!known()) return no("Unknown agent.");
      return { ok: true, value: { op: "connection_test", key } };
    }
    case "develop_brief": {
      if (typeof b.id !== "string" || !UUID.test(b.id)) return no("Missing the concept to develop.");
      return { ok: true, value: { op: "develop_brief", id: b.id } };
    }
    default: return no("Unknown action.");
  }
}
