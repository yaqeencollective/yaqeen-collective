import { NextResponse } from "next/server";
import { audit, bad, withAdmin } from "@/lib/admin-route";
import { parseStatusPatch } from "@/lib/admin-commerce";
import { revalidateTag } from "next/cache";

const KINDS = {
  subscribers: { table: "subscribers", cols: "id,email,status,source,consent_at,confirmed_at,created_at" },
  messages: { table: "contact_messages", cols: "id,name,email,topic,order_ref,message,status,created_at" },
  wholesale: { table: "wholesale_enquiries", cols: "id,name,organisation,email,audience,products,quantity,needed_by,notes,status,internal_notes,created_at" },
  reviews: { table: "reviews", cols: "id,product_handle,rating,title,body,author_name,source,verified_purchase,status,reviewed_at,created_at" },
} as const;
type Kind = keyof typeof KINDS;
const ONE: Record<Kind, "subscriber" | "message" | "wholesale" | "review"> = { subscribers: "subscriber", messages: "message", wholesale: "wholesale", reviews: "review" };

/** Customer-facing records. Reading is audited per list; status changes are validated per kind; reviews can only be moderated here, never authored. */
export async function GET(req: Request) {
  return withAdmin(req, async ({ db, userId }) => {
    const u = new URL(req.url);
    const kind = u.searchParams.get("kind") as Kind;
    if (!(kind in KINDS)) return bad("Unknown list.");
    const status = u.searchParams.get("status");
    let q = db.from(KINDS[kind].table).select(KINDS[kind].cols, { count: "exact" }).order("created_at", { ascending: false }).limit(200);
    if (status && /^[a-z_]{2,20}$/.test(status)) q = q.eq("status", status);
    const { data, count, error } = await q;
    if (error) return bad("Could not load.", 500);
    await audit(db, userId, "people.view", kind, { rows: (data ?? []).length });
    return NextResponse.json({ rows: data ?? [], total: count ?? 0 });
  });
}

export async function PATCH(req: Request) {
  return withAdmin(req, async ({ db, userId }) => {
    const body = await req.json().catch(() => null) as { kind?: string; bulk?: string } | null;
    const kind = body?.kind as Kind;
    if (!kind || !(kind in KINDS)) return bad("Unknown list.");
    // One action only: publish the genuine historical reviews that were imported from Judge.me or Shopify. Text, rating, date and name are untouched.
    if (kind === "reviews" && body?.bulk === "approve_imported") {
      const { data, error } = await db.from("reviews").update({ status: "approved", moderated_at: new Date().toISOString() }).eq("status", "pending").in("source", ["judgeme", "shopify"]).select("id");
      if (error) return bad("Could not save.", 500);
      await audit(db, userId, "reviews.approve_imported", "judgeme,shopify", { count: (data ?? []).length });
      revalidateTag("reviews", "max");
      return NextResponse.json({ ok: true, approved: (data ?? []).length });
    }
    const p = parseStatusPatch(ONE[kind], body);
    if (!p.ok) return bad(p.error);
    const patch: Record<string, unknown> = { status: p.row.status };
    if (kind === "wholesale" && p.row.notes !== undefined) patch.internal_notes = p.row.notes;
    if (kind === "subscribers") patch.unsubscribed_at = new Date().toISOString();
    const { error } = await db.from(KINDS[kind].table).update(patch).eq("id", p.row.id);
    if (error) return bad("Could not save.", 500);
    if (kind === "subscribers") await db.from("consent_events").insert({ subscriber_id: p.row.id, action: "opt_out", channel: "email", source: "admin" });
    await audit(db, userId, `people.${kind}`, p.row.id, { status: p.row.status });
    if (kind === "reviews") revalidateTag("reviews", "max");
    return NextResponse.json({ ok: true });
  });
}
