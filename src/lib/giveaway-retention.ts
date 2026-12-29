/**
 * Giveaway entrant data is erased automatically 90 days after the closing date (the published retention promise), unless the prize is still being
 * fulfilled. Scrubbing is an UPDATE (no DELETE): the entry row, its reference and status stay for the audit trail, the personal details go.
 */
export const RETENTION_DAYS = 90;
export type RetentionInput = { status: string; closes_at: string | null; fulfilment: string | null; hasDraw: boolean };
export function purgeDue(g: RetentionInput, now: Date = new Date()): { due: boolean; reason: string } {
  if (!["closed", "drawn"].includes(g.status)) return { due: false, reason: "Not closed" };
  if (!g.closes_at) return { due: false, reason: "No closing date" };
  if (now.getTime() < Date.parse(g.closes_at) + RETENTION_DAYS * 86_400_000) return { due: false, reason: "Within the retention period" };
  if (g.hasDraw && !["delivered", "forfeited"].includes(g.fulfilment ?? "")) return { due: false, reason: "Prize fulfilment is not finished" };
  return { due: true, reason: "Retention period over" };
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function purgeGiveawayEntries(db: any, now: Date = new Date()): Promise<{ giveaway: string; erased: number }[]> {
  const out: { giveaway: string; erased: number }[] = [];
  const { data: gws } = await db.from("giveaways").select("id,key,status,closes_at").in("status", ["closed", "drawn"]).limit(200);
  for (const g of (gws ?? []) as { id: string; key: string; status: string; closes_at: string | null }[]) {
    const { data: d } = await db.from("giveaway_draws").select("fulfilment").eq("giveaway_id", g.id).order("drawn_at", { ascending: false }).limit(1);
    const verdict = purgeDue({ status: g.status, closes_at: g.closes_at, fulfilment: d?.[0]?.fulfilment ?? null, hasDraw: Boolean(d?.length) }, now);
    if (!verdict.due) continue;
    const { data: rows } = await db.from("giveaway_entries").select("id").eq("giveaway_id", g.id).not("email", "like", "erased-%").limit(50000);
    const ids = ((rows ?? []) as { id: string }[]).map((r) => r.id);
    for (const id of ids) await db.from("giveaway_entries").update({ email: `erased-${id}@erased.invalid`, first_name: null, ig_handle: null, note: null }).eq("id", id);
    if (ids.length) { await db.from("audit_log").insert({ actor: "system:retention", action: "giveaway.retention_purge", subject: g.key, detail: { erased: ids.length } }); out.push({ giveaway: g.key, erased: ids.length }); }
  }
  return out;
}
