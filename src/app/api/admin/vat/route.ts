import { NextResponse } from "next/server";
import { audit, bad, withAdmin } from "@/lib/admin-route";
import { loadSalesForMonitor, loadVatConfig } from "@/lib/vat-data";
import { assess, normRef, parseLedgerText, parseVatConfig } from "@/lib/vat-monitor";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const today = () => new Date().toISOString().slice(0, 10);

/**
 * VAT turnover monitor for the founder. Read-only against orders and imported Shopify history; the only things written are the thresholds
 * (site_content "config.vat") and the sales ledger. It never registers the business, never switches Stripe Tax on and never changes a price.
 */
export async function GET(req: Request) {
  return withAdmin(req, async ({ db }) => {
    const asOf = today();
    const [config, data, ledger] = await Promise.all([
      loadVatConfig(db),
      loadSalesForMonitor(db, asOf),
      db.from("sales_ledger").select("id,channel,external_ref,sold_on,amount_pence,treatment,note,source,created_at").order("sold_on", { ascending: false }).order("created_at", { ascending: false }).limit(200),
    ]);
    return NextResponse.json({ config, assessment: assess(data.sales, config, asOf), counts: data.counts, notes: data.notes, ledger: ledger.data ?? [] });
  });
}

/** Save the thresholds, warning levels and the 30-day estimate. */
export async function PUT(req: Request) {
  return withAdmin(req, async ({ db, userId }) => {
    const body = await req.json().catch(() => null) as { value?: unknown } | null;
    const p = parseVatConfig(body?.value);
    if (!p.ok) return bad(p.error);
    const { error } = await db.from("site_content").upsert({ key: "config.vat", value: p.value, updated_at: new Date().toISOString() }, { onConflict: "key" });
    if (error) return bad("Could not save.", 500);
    await audit(db, userId, "vat.config", "config.vat", { registered: p.value.registered, registrationThresholdPence: p.value.registrationThresholdPence, warnings: p.value.warnings.length });
    return NextResponse.json({ ok: true });
  });
}

/** Add sales to the ledger (paste a CSV). Rows whose channel and reference already exist are skipped, never doubled. */
export async function POST(req: Request) {
  return withAdmin(req, async ({ db, userId }) => {
    const body = await req.json().catch(() => null) as { text?: unknown } | null;
    if (typeof body?.text !== "string" || body.text.length > 100_000) return bad("Paste the sales to add.");
    const { entries, errors } = parseLedgerText(body.text);
    if (errors.length && entries.length === 0) return NextResponse.json({ error: errors[0].line ? `Line ${errors[0].line}: ${errors[0].message}` : errors[0].message, errors }, { status: 400 });
    if (!entries.length) return bad("Nothing to add.");
    // Skip anything already there, comparing references the way a person would (case, spaces and a leading # ignored).
    const channels = [...new Set(entries.map((e) => e.channel))];
    const existing = await db.from("sales_ledger").select("channel,external_ref").in("channel", channels).limit(50_000);
    const have = new Set(((existing.data ?? []) as { channel: string; external_ref: string }[]).map((r) => `${r.channel}|${normRef(r.external_ref)}`));
    const fresh = entries.filter((e) => !have.has(`${e.channel}|${normRef(e.external_ref)}`));
    if (fresh.length) {
      const { error } = await db.from("sales_ledger").insert(fresh.map((e) => ({ ...e, source: "manual", created_by: `admin:${userId}` })));
      if (error) return bad("Could not save those sales. Check the references are not repeated.", 500);
    }
    await audit(db, userId, "vat.ledger.add", "sales_ledger", { added: fresh.length, skipped: entries.length - fresh.length, channels });
    return NextResponse.json({ ok: true, added: fresh.length, skipped: entries.length - fresh.length, errors });
  });
}

export async function DELETE(req: Request) {
  return withAdmin(req, async ({ db, userId }) => {
    const body = await req.json().catch(() => null) as { id?: unknown } | null;
    if (typeof body?.id !== "string" || !UUID.test(body.id)) return bad("Choose an entry.");
    const { error } = await db.from("sales_ledger").delete().eq("id", body.id);
    if (error) return bad("Could not remove it.", 500);
    await audit(db, userId, "vat.ledger.delete", "sales_ledger", { id: body.id });
    return NextResponse.json({ ok: true });
  });
}
