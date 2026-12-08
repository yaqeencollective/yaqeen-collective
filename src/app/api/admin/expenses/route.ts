import { NextResponse } from "next/server";
import { audit, bad, withAdmin } from "@/lib/admin-route";
import { expensesCsv, fromRow, parseExpense, toRow } from "@/lib/finance/expenses";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Business expense ledger. Amounts are only ever what the founder typed; nothing is imported or invented. CSV is formula-injection safe. */
export async function GET(req: Request) {
  return withAdmin(req, async ({ db }) => {
    const u = new URL(req.url);
    const hist = u.searchParams.get("history");
    if (hist) {
      if (!UUID.test(hist)) return bad("Unknown expense.");
      const { data } = await db.from("audit_log").select("action,detail,actor,created_at").eq("subject", `expense:${hist}`).order("created_at", { ascending: false }).limit(50);
      return NextResponse.json({ history: data ?? [] });
    }
    const { data, error } = await db.from("expenses").select("*").order("paid_on", { ascending: false }).limit(5000);
    if (error) return NextResponse.json({ error: "The expenses table is not available yet (migration 017).", expenses: [] }, { status: 503 });
    const expenses = (data ?? []).map(fromRow);
    if (u.searchParams.get("format") === "csv") return new Response(expensesCsv(expenses), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="yaqeen-expenses.csv"' } });
    return NextResponse.json({ expenses });
  });
}

export async function POST(req: Request) {
  return withAdmin(req, async ({ db, userId }) => {
    const p = parseExpense(await req.json().catch(() => null));
    if (!p.ok) return bad(p.error);
    const { data, error } = await db.from("expenses").insert(toRow(p.value)).select("id").single();
    if (error) return bad("Could not save the expense.", 500);
    await audit(db, userId, "expense.create", `expense:${data.id}`, { name: p.value.name, category: p.value.category, amountPence: p.value.amountPence, frequency: p.value.frequency });
    return NextResponse.json({ ok: true, id: data.id });
  });
}

/** Edit, re-categorise or cancel. The previous values are written to the audit trail. */
export async function PUT(req: Request) {
  return withAdmin(req, async ({ db, userId }) => {
    const body = await req.json().catch(() => null) as { id?: unknown } & Record<string, unknown> | null;
    if (typeof body?.id !== "string" || !UUID.test(body.id)) return bad("Unknown expense.");
    const p = parseExpense(body);
    if (!p.ok) return bad(p.error);
    const before = await db.from("expenses").select("*").eq("id", body.id).maybeSingle();
    if (!before.data) return bad("Unknown expense.", 404);
    const { error } = await db.from("expenses").update({ ...toRow(p.value), updated_at: new Date().toISOString() }).eq("id", body.id);
    if (error) return bad("Could not save the expense.", 500);
    await audit(db, userId, "expense.update", `expense:${body.id}`, { before: { name: before.data.name, category: before.data.category, amountPence: before.data.amount_pence, frequency: before.data.frequency, status: before.data.status }, after: { name: p.value.name, category: p.value.category, amountPence: p.value.amountPence, frequency: p.value.frequency, status: p.value.status } });
    return NextResponse.json({ ok: true });
  });
}
