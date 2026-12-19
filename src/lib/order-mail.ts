import "server-only";
import { orderConfirmation, shippingUpdate } from "./email-templates";
import { orderMailData, type Mailer, type StripeDb } from "./stripe-events";

/** Loads an order and sends its confirmation or shipping email. Returns false if the order has no email or does not exist. Keyed so a repeat press never double-sends within the same state. */
export async function sendOrderEmail(db: StripeDb, mail: Mailer, orderId: string, kind: "confirmation" | "shipping", key?: string): Promise<boolean> {
  const { data: o } = await db.from("orders").select("order_number,email,customer_name,items,total_pence,shipping_pence,discount_pence,shipping_address,tracking_carrier,tracking_number,tracking_url").eq("id", orderId).single();
  if (!o?.email) return false;
  if (kind === "confirmation") await mail("order_confirmation", o.email, orderConfirmation(orderMailData(o)), key ?? `order_confirmation:${orderId}`);
  else await mail("shipping_update", o.email, shippingUpdate({ orderNumber: o.order_number, name: o.customer_name, carrier: o.tracking_carrier, trackingNumber: o.tracking_number, trackingUrl: o.tracking_url }), key ?? `shipping_update:${orderId}:${o.tracking_number ?? ""}`);
  return true;
}
