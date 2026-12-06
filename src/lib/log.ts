/** One-line structured logs for Vercel's log viewer. Callers pass identifiers only (event id, order number); never emails, addresses or card data. */
export function logEvent(level: "info" | "warn" | "error", event: string, meta: Record<string, string | number | boolean | null | undefined> = {}) {
  const line = JSON.stringify({ level, event, ...meta, t: new Date().toISOString() });
  (level === "error" ? console.error : level === "warn" ? console.warn : console.log)(line);
}
