import { NextResponse } from "next/server";
import { audit, bad, withAdmin } from "@/lib/admin-route";
import { waitlistCsv, type WaitEntry } from "@/lib/launch";

const STATUS = ["active", "notified", "converted", "unsubscribed", "removed"];

/** Waiting-list export (CSV) with the same filters as the dashboard. Admin only; cells are neutralised against spreadsheet formulas. */
export async function GET(req: Request) {
  return withAdmin(req, async ({ db, userId }) => {
    const u = new URL(req.url);
    let q = db.from("waitlist_entries").select("*").order("created_at", { ascending: false }).limit(20000);
    const product = u.searchParams.get("product"); if (product) q = q.eq("product_handle", product);
    const kind = u.searchParams.get("kind"); if (kind === "product" || kind === "gift_box") q = q.eq("kind", kind);
    const colour = u.searchParams.get("colour"); if (colour) q = q.eq("colour", colour);
    const size = u.searchParams.get("size"); if (size) q = q.eq("size", size);
    if (u.searchParams.get("consent") === "yes") q = q.eq("consent", true);
    const { data, error } = await q;
    if (error) return bad("Could not export.", 500);
    const rows = (data as Record<string, unknown>[]).map((r) => ({ kind: r.kind, email: r.email, productHandle: r.product_handle, colour: r.colour, size: r.size, gift: r.gift, consent: r.consent, status: r.status, createdAt: r.created_at, source: r.source }) as WaitEntry & { source?: string });
    await audit(db, userId, "waitlist.export", "waitlist_entries", { rows: rows.length, filters: Object.fromEntries(u.searchParams) });
    return new NextResponse(waitlistCsv(rows as never), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="waitlist.csv"' } });
  });
}

export async function PATCH(req: Request) {
  return withAdmin(req, async ({ db, userId }) => {
    const b = (await req.json().catch(() => null)) as { id?: unknown; status?: unknown } | null;
    if (!b || typeof b.id !== "string" || !/^[0-9a-f-]{36}$/i.test(b.id) || !STATUS.includes(String(b.status))) return bad("Invalid request.");
    const { error } = await db.from("waitlist_entries").update({ status: b.status, ...(b.status === "notified" ? { notified_at: new Date().toISOString() } : {}) }).eq("id", b.id);
    if (error) return bad("Could not save.", 500);
    await audit(db, userId, "waitlist.status", b.id, { status: b.status });
    return NextResponse.json({ ok: true });
  });
}
