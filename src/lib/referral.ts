/** Creator referral codes: validation, storage rules and revenue attribution (pure, tested). A code only credits a creator; it never changes a price. */
export const REF_KEY = "yaqeen-ref";
export const REF_DAYS = 30;
const CODE = /^[a-z0-9][a-z0-9_-]{1,31}$/;

/** A usable code from a URL or request value, lower-cased, or null. */
export function parseRefCode(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const c = raw.trim().toLowerCase();
  return CODE.test(c) ? c : null;
}

export type StoredRef = { code: string; at: number };
export function freshRef(stored: unknown, now: number): string | null {
  const s = stored as StoredRef | null;
  if (!s || typeof s !== "object") return null;
  const code = parseRefCode(s.code);
  if (!code || typeof s.at !== "number" || !Number.isFinite(s.at)) return null;
  return now - s.at <= REF_DAYS * 86_400_000 && s.at <= now + 60_000 ? code : null;
}

export type Creator = { code: string; commission_bps: number | null; status: string };
export type RefOrder = { creator_code: string; total_pence: number; refunded_pence: number };

/** Only creators whose terms are agreed can be credited. */
export const creditable = (c: Pick<Creator, "status">) => c.status === "agreed" || c.status === "active";

/** Orders, net revenue (after refunds) and the commission that would be due at the agreed rate. Nothing is paid by this: payment is a manual, written agreement. */
export function creatorPerformance(creators: Creator[], orders: RefOrder[]) {
  return creators.map((c) => {
    const mine = orders.filter((o) => o.creator_code === c.code);
    const revenuePence = mine.reduce((s, o) => s + Math.max(0, o.total_pence - o.refunded_pence), 0);
    const commissionPence = c.commission_bps == null ? null : Math.round((revenuePence * c.commission_bps) / 10_000);
    return { code: c.code, orders: mine.length, revenuePence, commissionPence };
  });
}
