import { NextRequest, NextResponse } from "next/server";
import { parseEnquiry } from "@/lib/enquiry";
import { dbReady } from "@/lib/db-ready";

/** Wholesale / partnership enquiry → `wholesale_enquiries` (its own pipeline; never added to the marketing list). */
export async function POST(req: NextRequest) {
  const parsed = parseEnquiry(await req.json().catch(() => null));
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  if (!dbReady()) return NextResponse.json({ error: "Our enquiry form is opening soon — please email support@yaqeencollective.com in the meantime." }, { status: 503 });
  const e = parsed.value;
  try {
    const { createServerClient } = await import("@/lib/supabase/server");
    const db = createServerClient();
    const { error } = await db.from("wholesale_enquiries").insert({
      name: e.name, organisation: e.organisation, email: e.email, audience: e.audience, products: e.products,
      quantity: e.quantity, needed_by: e.neededBy, notes: e.notes || null, marketing_opt_in: e.marketingOptIn,
    });
    if (error) throw error;
    await db.from("customer_events").insert({ type: "wholesale_enquiry", email: e.email, payload: { organisation: e.organisation, quantity: e.quantity } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
