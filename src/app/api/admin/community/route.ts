import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { audit, bad, withAdmin } from "@/lib/admin-route";
import { LIVE_ORDERS_FILTER } from "@/lib/orders-filter";
import { isTestEmail } from "@/lib/test-contact";
import { approvalBlockers, cleanText, drawWinner, newEntryReference, parseCommunityConfig } from "@/lib/community";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const day = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString();
const tally = (xs: (string | null | undefined)[]) => { const m: Record<string, number> = {}; for (const x of xs) { const k = x || "unknown"; m[k] = (m[k] ?? 0) + 1; } return m; };

/** Community and Growth. Counts and settings only unless a single giveaway is requested. Test contacts never count. Every figure comes from the database; nothing is estimated. */
export async function GET(req: Request) {
  return withAdmin(req, async ({ db, userId }) => {
    const u = new URL(req.url);
    const [{ data: subsAll }, { data: events }, { data: wl }, { data: gws }, { data: cfgRow }, { data: outbox }, { data: touches }, { data: queueRow }] = await Promise.all([
      db.from("subscribers").select("email,status,source,interests,created_at,confirmed_at").limit(50000),
      db.from("community_events").select("kind,source,created_at").limit(50000),
      db.from("waitlist_entries").select("email,discount_code,discount_redeemed_at,consent,status").eq("campaign", "winter-drop").is("erased_at", null).limit(20000),
      db.from("giveaways").select("*").order("created_at", { ascending: false }).limit(50),
      db.from("site_content").select("value").eq("key", "config.community").maybeSingle(),
      db.from("email_outbox").select("template,status,created_at").gte("created_at", day(30)).limit(20000),
      db.from("attribution_touches").select("source,medium,campaign,order_id,created_at").not("order_id", "is", null).gte("created_at", day(90)).limit(5000),
      db.from("site_content").select("value").eq("key", "config.whatsapp_queue").maybeSingle(),
    ]);
    const subs = ((subsAll ?? []) as { email: string; status: string; source: string; interests: string[] | null; created_at: string; confirmed_at: string | null }[]).filter((s) => !isTestEmail(s.email));
    const live = subs.filter((s) => s.status !== "unsubscribed");
    const since = (n: number) => subs.filter((s) => s.created_at >= day(n)).length;
    const ev = (events ?? []) as { kind: string; source: string | null; created_at: string }[];
    const clicks = (k: string) => ({ total: ev.filter((e) => e.kind === k).length, last7: ev.filter((e) => e.kind === k && e.created_at >= day(7)).length, last30: ev.filter((e) => e.kind === k && e.created_at >= day(30)).length, bySource: tally(ev.filter((e) => e.kind === k).map((e) => e.source)) });
    const winter = ((wl ?? []) as { email: string; discount_code: string | null; discount_redeemed_at: string | null; consent: boolean }[]).filter((w) => !isTestEmail(w.email));
    // Giveaways with entry counts (test contacts excluded from entries).
    const gw = (gws ?? []) as { id: string; key: string }[];
    const { data: ents } = gw.length ? await db.from("giveaway_entries").select("giveaway_id,email,route,status,marketing_consent").in("giveaway_id", gw.map((g) => g.id)).limit(50000) : { data: [] };
    const { data: draws } = gw.length ? await db.from("giveaway_draws").select("id,giveaway_id,eligible_count,winner_entry_id,drawn_at,notified_at,fulfilment,randomness").in("giveaway_id", gw.map((g) => g.id)).order("drawn_at", { ascending: false }).limit(200) : { data: [] };
    const E = ((ents ?? []) as { giveaway_id: string; email: string; route: string; status: string; marketing_consent: boolean }[]).filter((e) => !isTestEmail(e.email));
    const giveaways = (gws ?? []).map((g: Record<string, unknown>) => { const mine = E.filter((e) => e.giveaway_id === g.id); return { ...g, counts: { total: mine.length, valid: mine.filter((e) => e.status === "valid").length, pending: mine.filter((e) => e.status === "pending").length, invalid: mine.filter((e) => e.status === "invalid").length, instagram: mine.filter((e) => e.route === "instagram").length, web: mine.filter((e) => e.route === "web").length, optedIntoEmail: mine.filter((e) => e.marketing_consent).length }, draw: ((draws ?? []) as { giveaway_id: string }[]).find((d) => d.giveaway_id === g.id) ?? null }; });
    let entries: unknown[] | undefined;
    const gk = u.searchParams.get("giveaway");
    if (gk) { const g = gw.find((x) => x.key === gk); if (g) { const { data } = await db.from("giveaway_entries").select("id,reference,email,first_name,route,ig_handle,status,note,marketing_consent,created_at").eq("giveaway_id", g.id).order("created_at", { ascending: false }).limit(500); entries = data ?? []; await audit(db, userId, "giveaway.entries_view", gk); } }
    // Orders that arrived through a tagged link (only where the visitor allowed analytics): revenue is paid minus refunds, from the orders table.
    const tIds = ((touches ?? []) as { order_id: string }[]).map((t) => t.order_id);
    const { data: tOrders } = tIds.length ? await db.from("orders").select("id,total_pence,refunded_pence").or(LIVE_ORDERS_FILTER).in("payment_status", ["paid", "partially_refunded", "refunded"]).in("id", tIds) : { data: [] };
    const net = new Map(((tOrders ?? []) as { id: string; total_pence: number; refunded_pence: number | null }[]).map((o) => [o.id, o.total_pence - (o.refunded_pence ?? 0)]));
    const bySource: Record<string, { orders: number; netPence: number }> = {};
    for (const t of (touches ?? []) as { source: string | null; campaign: string | null; order_id: string }[]) { if (!net.has(t.order_id)) continue; const k = `${t.source ?? "direct"}${t.campaign ? ` / ${t.campaign}` : ""}`; (bySource[k] ??= { orders: 0, netPence: 0 }); bySource[k].orders++; bySource[k].netPence += net.get(t.order_id) ?? 0; }
    const sent = (outbox ?? []) as { template: string; status: string }[];
    const cfg = parseCommunityConfig(cfgRow?.value ?? {});
    return NextResponse.json({
      config: cfg.ok ? cfg.value : { whatsappChannelUrl: null, whatsappGroupUrl: null, whatsappFollowers: null, whatsappFollowersAt: null },
      email: { total: subs.length, subscribed: subs.filter((s) => s.status === "subscribed").length, pending: subs.filter((s) => s.status === "pending").length, unsubscribed: subs.filter((s) => s.status === "unsubscribed").length, bounced: subs.filter((s) => s.status === "bounced").length, new7: since(7), new30: since(30), bySource: tally(live.map((s) => s.source)), interests: tally(live.flatMap((s) => s.interests ?? [])) },
      whatsapp: { channel: clicks("whatsapp_channel_click"), group: clicks("whatsapp_group_click") },
      winter: { registrants: winter.length, withMarketingConsent: winter.filter((w) => w.consent).length, codesIssued: winter.filter((w) => w.discount_code).length, codesRedeemed: winter.filter((w) => w.discount_redeemed_at).length },
      giveaways, entries, queue: (queueRow?.value && typeof queueRow.value === "object" ? queueRow.value : {}) as Record<string, string>,
      sends: { last30: sent.length, delivered: sent.filter((s) => s.status === "sent").length, failed: sent.filter((s) => s.status === "failed").length, byTemplate: tally(sent.map((s) => s.template)) },
      attributed: { bySource, note: "Only orders whose visitor accepted analytics carry a source, so this is a floor, not total revenue." },
      limitations: ["WhatsApp numbers are clicks on our link. The website cannot see who joins the Channel or group, so memberships are not verified.", "Email open and click rates need the Resend webhook, which is not connected yet, so they are not shown rather than estimated.", "Gross profit appears only where product costs are confirmed in Admin > Finance.", "Test contacts are excluded from every count."],
    });
  });
}

export async function PUT(req: Request) {
  return withAdmin(req, async ({ db, userId }) => {
    const b = (await req.json().catch(() => null)) as { config?: unknown } | null; if (!b) return bad("Invalid request.");
    const p = parseCommunityConfig(b.config); if (!p.ok) return bad(p.error);
    const { error } = await db.from("site_content").upsert({ key: "config.community", value: p.value, updated_at: new Date().toISOString() }, { onConflict: "key" });
    if (error) return bad("Could not save.", 500);
    await audit(db, userId, "community.config", "whatsapp", { channel: Boolean(p.value.whatsappChannelUrl), group: Boolean(p.value.whatsappGroupUrl) });
    revalidateTag("settings", "max");
    return NextResponse.json({ ok: true });
  });
}

type Body = { action?: string; id?: string; key?: string; giveaway?: Record<string, unknown>; handle?: string; note?: string; status?: string; fulfilment?: string };
export async function POST(req: Request) {
  return withAdmin(req, async ({ db, userId }) => {
    const b = (await req.json().catch(() => null)) as Body | null; if (!b?.action) return bad("Invalid request.");
    if (b.action === "queue_status") {
      const date = typeof b.key === "string" && /^\d{4}-\d{2}-\d{2}$/.test(b.key) ? b.key : null; if (!date || !["draft", "approved", "posted", "skipped"].includes(String(b.status))) return bad("Invalid request.");
      const { data: cur } = await db.from("site_content").select("value").eq("key", "config.whatsapp_queue").maybeSingle();
      const next = { ...((cur?.value && typeof cur.value === "object" ? cur.value : {}) as Record<string, string>), [date]: String(b.status) };
      const { error } = await db.from("site_content").upsert({ key: "config.whatsapp_queue", value: next, updated_at: new Date().toISOString() }, { onConflict: "key" });
      if (error) return bad("Could not save.", 500); await audit(db, userId, "whatsapp.queue", date, { status: b.status }); return NextResponse.json({ ok: true });
    }
    const gid = typeof b.id === "string" && UUID.test(b.id) ? b.id : null;
    const getG = async () => (gid ? (await db.from("giveaways").select("*").eq("id", gid).maybeSingle()).data : null);
    if (b.action === "giveaway_save") {
      const g = b.giveaway ?? {}; const key = typeof g.key === "string" ? g.key.trim().toLowerCase() : ""; if (!/^[a-z0-9][a-z0-9-]{0,40}$/.test(key)) return bad("Give the giveaway a short key using letters, numbers and dashes.");
      const row = { key, name: String(g.name ?? "").slice(0, 120), prize: String(g.prize ?? "").slice(0, 300), prize_confirmed: g.prize_confirmed === true, eligibility: String(g.eligibility ?? "UK residents aged 18 or over.").slice(0, 600), instructions: String(g.instructions ?? "").slice(0, 1200), terms: String(g.terms ?? "").slice(0, 12000), opens_at: g.opens_at ? new Date(String(g.opens_at)).toISOString() : null, closes_at: g.closes_at ? new Date(String(g.closes_at)).toISOString() : null, entry_limit: 1, keyword: cleanText(g.keyword, 60), cost_pence: Math.max(0, Math.round(Number(g.cost_pence ?? 0)) || 0) };
      if (row.name.length < 3) return bad("Give the giveaway a name.");
      const { data: cur } = await db.from("giveaways").select("id,status").eq("key", key).maybeSingle();
      if (cur && cur.status !== "draft") return bad("An approved giveaway cannot be edited. Close it and create a new one.");
      const { error } = cur ? await db.from("giveaways").update(row).eq("id", cur.id) : await db.from("giveaways").insert(row);
      if (error) return bad("Could not save the giveaway.", 500);
      await audit(db, userId, "giveaway.save", key); return NextResponse.json({ ok: true });
    }
    const g = await getG(); if (!g) return bad("Giveaway not found.", 404);
    if (b.action === "giveaway_approve") {
      if (g.status !== "draft") return bad("Already approved.");
      const blockers = approvalBlockers(g); if (blockers.length) return NextResponse.json({ ok: false, blockers });
      await db.from("giveaways").update({ status: "approved", approved_at: new Date().toISOString() }).eq("id", g.id);
      await audit(db, userId, "giveaway.approve", g.key); return NextResponse.json({ ok: true });
    }
    if (b.action === "giveaway_purge") {
      // Terms promise deletion within 3 months of the draw. Entries are scrubbed (no DELETE): the row stays for the audit trail, the personal details go.
      if (!["drawn", "closed"].includes(g.status) || !g.closes_at || Date.now() < Date.parse(g.closes_at) + 90 * 86_400_000) return bad("Entries can be erased once 90 days have passed since the closing date.");
      const { data: rows } = await db.from("giveaway_entries").select("id").eq("giveaway_id", g.id).limit(50000);
      for (const r of (rows ?? []) as { id: string }[]) await db.from("giveaway_entries").update({ email: `erased-${r.id}@erased.invalid`, first_name: null, ig_handle: null, note: null }).eq("id", r.id);
      await audit(db, userId, "giveaway.purge", g.key, { rows: (rows ?? []).length }); return NextResponse.json({ ok: true });
    }
    if (b.action === "giveaway_close") { await db.from("giveaways").update({ status: g.status === "drawn" ? "drawn" : "closed" }).eq("id", g.id); await audit(db, userId, "giveaway.close", g.key); return NextResponse.json({ ok: true }); }
    if ((b.action === "ig_entry" || b.action === "draw") && (g as { entry_mode?: string }).entry_mode === "admin") return bad("This is the Community Draw. Use its own panel to add entries and to draw both prizes.", 409);
    if (b.action === "ig_entry") {
      const handle = (cleanText(b.handle) ?? "").replace(/^@/, "").toLowerCase(); if (!/^[a-z0-9._]{1,30}$/.test(handle)) return bad("Enter the Instagram username.");
      if (g.status === "draft") return bad("Approve the giveaway before recording entries.");
      const { error } = await db.from("giveaway_entries").insert({ giveaway_id: g.id, reference: newEntryReference(), email: `${handle}@instagram.invalid`, route: "instagram", ig_handle: handle, status: "valid", note: cleanText(b.note, 300) });
      if (error) return bad((error as { code?: string }).code === "23505" ? "That Instagram account is already entered." : "Could not record the entry.", (error as { code?: string }).code === "23505" ? 409 : 500);
      await audit(db, userId, "giveaway.ig_entry", g.key, { handle }); return NextResponse.json({ ok: true });
    }
    if (b.action === "entry_status") {
      const eid = typeof b.key === "string" && UUID.test(b.key) ? b.key : null; if (!eid || !["valid", "invalid", "pending"].includes(String(b.status))) return bad("Invalid request.");
      await db.from("giveaway_entries").update({ status: b.status, note: cleanText(b.note, 300) }).eq("id", eid).eq("giveaway_id", g.id); await audit(db, userId, "giveaway.entry_status", g.key, { status: b.status }); return NextResponse.json({ ok: true });
    }
    if (b.action === "draw") {
      if (g.status === "draft") return bad("Approve the giveaway first.");
      if (g.status === "drawn") return bad("A winner has already been drawn. Redraws are not allowed; mark the prize forfeited and record a new giveaway if needed.");
      if (g.closes_at && Date.parse(g.closes_at) > Date.now()) return bad("The giveaway has not closed yet.");
      const { data: el } = await db.from("giveaway_entries").select("id,email").eq("giveaway_id", g.id).eq("status", "valid").limit(50000);
      const eligible = ((el ?? []) as { id: string; email: string }[]).filter((e) => !isTestEmail(e.email));
      const r = drawWinner(eligible); if (!r) return bad("There are no valid entries to draw from.");
      const { error } = await db.from("giveaway_draws").insert({ giveaway_id: g.id, eligible_count: eligible.length, winner_entry_id: r.winner.id, randomness: r.proof, drawn_by: `admin:${userId}` });
      if (error) return bad("Could not record the draw.", 500);
      await db.from("giveaways").update({ status: "drawn" }).eq("id", g.id); await audit(db, userId, "giveaway.draw", g.key, { eligible: eligible.length });
      return NextResponse.json({ ok: true, eligible: eligible.length });
    }
    if (b.action === "draw_update") {
      const patch: Record<string, unknown> = {}; if (b.fulfilment && ["not_started", "contacted", "address_received", "dispatched", "delivered", "forfeited"].includes(b.fulfilment)) patch.fulfilment = b.fulfilment;
      if (b.status === "notified") patch.notified_at = new Date().toISOString();
      if (!Object.keys(patch).length) return bad("Nothing to update.");
      await db.from("giveaway_draws").update(patch).eq("giveaway_id", g.id); await audit(db, userId, "giveaway.draw_update", g.key, patch); return NextResponse.json({ ok: true });
    }
    return bad("Unknown action.");
  });
}
