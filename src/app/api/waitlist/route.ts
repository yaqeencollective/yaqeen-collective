import { NextRequest, NextResponse } from "next/server";
import { collectingCustomerData, DATA_CLOSED_MESSAGE } from "@/lib/launch-flags";
import { dbReady } from "@/lib/db-ready";
import { getProducts } from "@/lib/commerce";
import { loadGiftConfig } from "@/lib/gifts/load";
import { validateWaitlist } from "@/lib/waitlist";
import { getConfig } from "@/lib/content";
import { deliver, waitlistConfirmation } from "@/lib/email";
import { waitlistMail } from "@/lib/email-templates";
import { allowRequest } from "@/lib/rate-limit";

const MAX_BODY = 8_000;

/**
 * Early-access waiting list for upcoming products and gift boxes. No payment is involved and none is ever requested.
 * - The browser sends only handles, option values, variant ids and a message; titles, categories and totals are resolved here.
 * - Marketing consent is a separate tick stored with the exact wording shown; registering never implies it.
 * - The same email asking for the same thing twice is one row (unique (email, dedupe_key)); the answer is identical either way,
 *   so the form cannot be used to discover who is already registered.
 * - Without a database it answers 503 honestly. It never claims an email was sent.
 */
export async function POST(req: NextRequest) {
  if (!collectingCustomerData()) return NextResponse.json({ error: DATA_CLOSED_MESSAGE }, { status: 503 });
  const raw = await req.text();
  if (raw.length > MAX_BODY) return NextResponse.json({ error: "Invalid request." }, { status: 413 });
  let b: Record<string, unknown> | null = null;
  try { b = JSON.parse(raw) as Record<string, unknown>; } catch { /* handled below */ }
  if (!b || typeof b !== "object" || (typeof b.website === "string" && b.website)) return NextResponse.json({ error: "Invalid request." }, { status: 400 });

  const [products, gifts] = await Promise.all([getProducts(), loadGiftConfig()]);
  const result = validateWaitlist(b, products, gifts);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 });
  if (!dbReady()) return NextResponse.json({ error: "Early access registration is opening soon. Please check back shortly." }, { status: 503 });

  if (!(await allowRequest(req, "waitlist", 10, 600))) return NextResponse.json({ error: "Too many attempts. Please wait a few minutes and try again." }, { status: 429 });
  const r = result.record;
  try {
    const { createServerClient } = await import("@/lib/supabase/server");
    const db = createServerClient();
    const { newsletter } = await getConfig();
    const { data: inserted, error } = await db
      .from("waitlist_entries")
      .upsert(
        { kind: r.kind, email: r.email, product_handle: r.productHandle, product_title: r.productTitle, colour: r.colour, size: r.size, gift: r.gift, consent: r.consent, consent_text: r.consent ? newsletter.consentText : null, source: r.source, dedupe_key: r.dedupeKey },
        { onConflict: "email,dedupe_key", ignoreDuplicates: true },
      )
      .select("id");
    if (error) throw error;
    const isNew = Boolean(inserted?.length);

    if (isNew) {
      await db.from("customer_events").insert({ type: "waitlist_joined", email: r.email, payload: { kind: r.kind, product: r.productHandle, colour: r.colour, size: r.size, source: r.source } });
      if (r.consent) {
        const { data } = await db.from("subscribers").upsert({ email: r.email, status: "pending", source: `waitlist-${r.source}`, consent_text: newsletter.consentText, consent_at: new Date().toISOString() }, { onConflict: "email", ignoreDuplicates: true }).select("id").maybeSingle();
        if (data) await db.from("consent_events").insert({ subscriber_id: data.id, action: "opt_in", text_shown: newsletter.consentText, source: `waitlist-${r.source}` });
      }
      const wl = waitlistConfirmation(r);
      const html = waitlistMail(wl.text, wl.subject);
      await deliver(db as never, "waitlist_confirmation", { ...wl, html: html.html }, { dedupeKey: `waitlist:${r.email}:${r.dedupeKey}` });
    }
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
