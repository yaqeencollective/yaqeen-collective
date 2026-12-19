/**
 * When review requests may be sent. Pure and conservative: no request goes out unless the workflow is enabled, the order is paid and
 * delivered (or, when allowed, past an explicitly estimated delivery date), the customer has not opted out, and nothing has gone wrong.
 */
export type Settings = { requests_enabled: boolean; request_delay_days: number; reminder_delay_days: number; estimated_delivery_days: number | null; link_valid_days: number };
export type OrderFacts = {
  payment_status: string; fulfilment_status: string; delivered_at: string | null; shipped_at: string | null; created_at: string;
  refunded_pence: number; total_pence: number; email: string | null; needs_review?: boolean | null;
};
const DAY = 86_400_000;
const at = (iso: string, days: number) => new Date(new Date(iso).getTime() + days * DAY);

export type Plan =
  | { ok: true; sendAfter: Date; reminderAfter: Date; expiresAt: Date; basis: "confirmed" | "estimated" }
  | { ok: false; reason: string };

/** Why an order must not be asked at all (also used to cancel a request that was already scheduled). */
export function suppression(o: OrderFacts, optedOut: boolean): string | null {
  if (optedOut) return "Customer opted out of review invitations";
  if (!o.email) return "No email address on the order";
  if (o.payment_status !== "paid" && o.payment_status !== "partially_refunded") return `Order is ${o.payment_status}`;
  if (o.fulfilment_status === "cancelled") return "Order cancelled";
  if (o.refunded_pence >= o.total_pence && o.total_pence > 0) return "Order fully refunded";
  if (o.needs_review) return "Order needs the founder's attention first";
  return null;
}

export function planRequest(o: OrderFacts, s: Settings, optedOut: boolean): Plan {
  const why = suppression(o, optedOut);
  if (why) return { ok: false, reason: why };
  if (o.fulfilment_status === "delivered" && o.delivered_at) {
    const sendAfter = at(o.delivered_at, s.request_delay_days);
    return { ok: true, sendAfter, reminderAfter: at(sendAfter.toISOString(), s.reminder_delay_days), expiresAt: at(sendAfter.toISOString(), s.link_valid_days), basis: "confirmed" };
  }
  // No confirmed delivery: only an explicitly configured estimate may be used, and only for a shipped order.
  if (s.estimated_delivery_days != null && o.shipped_at && o.fulfilment_status === "shipped") {
    const est = at(o.shipped_at, s.estimated_delivery_days);
    const sendAfter = at(est.toISOString(), s.request_delay_days);
    return { ok: true, sendAfter, reminderAfter: at(sendAfter.toISOString(), s.reminder_delay_days), expiresAt: at(sendAfter.toISOString(), s.link_valid_days), basis: "estimated" };
  }
  return { ok: false, reason: "Delivery not confirmed" };
}

export type RequestRow = { status: string; send_after: string; reminder_after: string | null; sent_at: string | null; reminder_sent_at: string | null; expires_at: string };
/** What to do with a stored request right now. Reminders: one only, and only if no review has been submitted. */
export function nextAction(r: RequestRow, s: Settings, now: Date, suppressed: string | null): "send" | "remind" | "expire" | "suppress" | "wait" {
  if (!s.requests_enabled) return "wait";
  if (["submitted", "suppressed", "failed", "expired"].includes(r.status)) return "wait";
  if (suppressed) return "suppress";
  if (new Date(r.expires_at) <= now) return "expire";
  if (r.status === "scheduled" && new Date(r.send_after) <= now) return "send";
  if (r.status === "sent" && !r.reminder_sent_at && r.reminder_after && new Date(r.reminder_after) <= now) return "remind";
  return "wait";
}
