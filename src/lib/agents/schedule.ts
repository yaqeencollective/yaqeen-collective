/**
 * Agent schedules. Pure (no I/O), unit-tested. Times are UTC so a schedule means the same thing wherever the server runs.
 *   daily@HH            every day at HH:00
 *   weekly@D@HH         D = 0 (Sunday) to 6 (Saturday), at HH:00
 * The platform cron only wakes the runner (once a day on the Hobby plan); a schedule is "due" when its most recent slot has passed
 * and the agent has not run since that slot. A missed wake-up therefore runs late, never twice and never not at all.
 */
export type Schedule = { kind: "daily"; hour: number } | { kind: "weekly"; day: number; hour: number };

export function parseSchedule(raw: string): Schedule | null {
  const d = /^daily@(\d{1,2})$/.exec(raw);
  if (d) { const hour = Number(d[1]); return hour >= 0 && hour <= 23 ? { kind: "daily", hour } : null; }
  const w = /^weekly@([0-6])@(\d{1,2})$/.exec(raw);
  if (w) { const hour = Number(w[2]); return hour >= 0 && hour <= 23 ? { kind: "weekly", day: Number(w[1]), hour } : null; }
  return null;
}

export const formatSchedule = (s: Schedule) => (s.kind === "daily" ? `daily@${s.hour}` : `weekly@${s.day}@${s.hour}`);

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export const describeSchedule = (s: Schedule) => `${s.kind === "daily" ? "Every day" : `Every ${DAYS[s.day]}`} at ${String(s.hour).padStart(2, "0")}:00 UTC`;

/** The most recent time this schedule should have fired, at or before `now`. */
export function lastSlot(s: Schedule, now: Date): Date {
  const t = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), s.hour));
  if (s.kind === "daily") { if (t > now) t.setUTCDate(t.getUTCDate() - 1); return t; }
  let back = (now.getUTCDay() - s.day + 7) % 7;
  t.setUTCDate(t.getUTCDate() - back);
  if (t > now) { back = 7; t.setUTCDate(t.getUTCDate() - 7); }
  return t;
}

/** Due when the latest slot has passed and nothing has run since it. `lastRunAt` is the start of the last run of any kind. */
export function isDue(s: Schedule, lastRunAt: string | null, now: Date): boolean {
  const slot = lastSlot(s, now);
  if (!lastRunAt) return true;
  const last = new Date(lastRunAt);
  return Number.isNaN(last.getTime()) ? true : last < slot;
}

/** ISO week label, used to make a weekly email idempotent (a retried run sends one message, not two). */
export function weekKey(now: Date): string {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const y = d.getUTCFullYear();
  const week = Math.ceil(((d.getTime() - Date.UTC(y, 0, 1)) / 86_400_000 + 1) / 7);
  return `${y}-W${String(week).padStart(2, "0")}`;
}
