/** Creator partnerships and the content plan: validation only (pure, tested). Nothing here contacts anyone or pays anyone. */
export const PLATFORMS = ["instagram", "tiktok", "youtube", "other"] as const;
export const CREATOR_STATUS = ["prospect", "contacted", "agreed", "active", "paused", "ended"] as const;
export const CHANNELS = ["instagram", "tiktok", "email", "site", "creators", "wholesale", "ops"] as const;
export const PLAN_STATUS = ["planned", "drafted", "approved", "done", "skipped"] as const;

export type GrowthOp =
  | { op: "creator.add"; code: string; name: string; platform: (typeof PLATFORMS)[number]; handle: string | null; commissionBps: number | null; notes: string | null }
  | { op: "creator.status"; id: string; status: (typeof CREATOR_STATUS)[number] }
  | { op: "plan.add"; dueOn: string; channel: (typeof CHANNELS)[number]; title: string; notes: string | null }
  | { op: "plan.status"; id: string; status: (typeof PLAN_STATUS)[number] };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CODE = /^[a-z0-9][a-z0-9_-]{1,31}$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const oneOf = <T extends readonly string[]>(list: T, v: unknown): v is T[number] => typeof v === "string" && (list as readonly string[]).includes(v);
const text = (v: unknown, max: number): string | null | undefined => (v === undefined || v === null || v === "" ? null : typeof v === "string" && v.trim().length <= max ? v.trim() : undefined);
const validDay = (s: string) => DAY.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`)) && new Date(`${s}T00:00:00Z`).toISOString().slice(0, 10) === s;

export function parseGrowthOp(raw: unknown): { ok: true; value: GrowthOp } | { ok: false; error: string } {
  const b = raw as Record<string, unknown> | null;
  if (!b || typeof b !== "object") return { ok: false, error: "Invalid request." };
  if (b.op === "creator.add") {
    const code = typeof b.code === "string" ? b.code.trim().toLowerCase() : "";
    if (!CODE.test(code)) return { ok: false, error: "The code needs 2 to 32 lower-case letters, digits, dashes or underscores." };
    const name = typeof b.name === "string" ? b.name.trim() : "";
    if (!name || name.length > 120) return { ok: false, error: "Add the creator's name." };
    const platform = b.platform ?? "instagram";
    if (!oneOf(PLATFORMS, platform)) return { ok: false, error: "Choose a platform." };
    const handle = text(b.handle, 80); const notes = text(b.notes, 1000);
    if (handle === undefined || notes === undefined) return { ok: false, error: "That text is too long." };
    let commissionBps: number | null = null;
    if (b.commissionPct !== undefined && b.commissionPct !== null && b.commissionPct !== "") {
      const pct = Number(b.commissionPct);
      if (!Number.isFinite(pct) || pct < 0 || pct > 50) return { ok: false, error: "Commission must be between 0% and 50%." };
      commissionBps = Math.round(pct * 100);
    }
    return { ok: true, value: { op: "creator.add", code, name, platform, handle, commissionBps, notes } };
  }
  if (b.op === "creator.status") {
    if (typeof b.id !== "string" || !UUID.test(b.id)) return { ok: false, error: "Unknown creator." };
    if (!oneOf(CREATOR_STATUS, b.status)) return { ok: false, error: "Choose a status." };
    return { ok: true, value: { op: "creator.status", id: b.id, status: b.status } };
  }
  if (b.op === "plan.add") {
    if (typeof b.dueOn !== "string" || !validDay(b.dueOn)) return { ok: false, error: "Choose a valid date." };
    if (!oneOf(CHANNELS, b.channel)) return { ok: false, error: "Choose a channel." };
    const title = typeof b.title === "string" ? b.title.trim() : "";
    if (title.length < 2 || title.length > 160) return { ok: false, error: "Give the task a short title." };
    const notes = text(b.notes, 1000);
    if (notes === undefined) return { ok: false, error: "That note is too long." };
    return { ok: true, value: { op: "plan.add", dueOn: b.dueOn, channel: b.channel, title, notes } };
  }
  if (b.op === "plan.status") {
    if (typeof b.id !== "string" || !UUID.test(b.id)) return { ok: false, error: "Unknown task." };
    if (!oneOf(PLAN_STATUS, b.status)) return { ok: false, error: "Choose a status." };
    return { ok: true, value: { op: "plan.status", id: b.id, status: b.status } };
  }
  return { ok: false, error: "Unknown action." };
}

/** Tasks still to do, soonest first; overdue ones are flagged. `today` is a YYYY-MM-DD string. */
export function planAgenda<T extends { due_on: string; status: string }>(rows: T[], today: string) {
  const open = rows.filter((r) => r.status === "planned" || r.status === "drafted").sort((a, b) => a.due_on.localeCompare(b.due_on));
  return open.map((r) => ({ ...r, overdue: r.due_on < today }));
}
