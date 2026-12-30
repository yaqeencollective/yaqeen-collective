import { NextResponse } from "next/server";
import { audit, bad, withAdmin } from "@/lib/admin-route";
import { approvalBlockers, cleanText, newEntryReference, parseCommunityConfig } from "@/lib/community";
import {
  COMMUNITY_DRAW_RECORD, PRIZES, baseStatus, closeSummary, communityLookup, confirmBlockers, drawTwo, entriesOpen, findDuplicate, normaliseEmail, normaliseHandle, resolveClose,
  type CloseRule, type FollowerRecord,
} from "@/lib/community-draw";

/** Community Draw admin API. Every response here can contain personal details (Instagram usernames, email addresses), so it is admin-only (withAdmin) and audit entries carry entry references, never details. */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const LEGACY: Record<string, string> = { confirmed: "valid", pending: "pending", missing_info: "pending", duplicate: "invalid" };
type G = { id: string; key: string; status: string; entry_mode: string; close_rule: CloseRule | null; closes_at: string | null; prize_confirmed: boolean; approved_at: string | null };
type EntryRow = { id: string; reference: string; email: string; ig_handle: string | null; email_key: string | null; ig_key: string | null; draw_status: string; duplicate_of: string | null; community_match: boolean; community_status: string | null; duplicate_reason: string | null; community_matched_at: string | null; whatsapp_verified: boolean; whatsapp_verified_at: string | null; whatsapp_note: string | null; note: string | null; entered_at: string; confirmed_at: string | null; created_at: string };
const ENTRY_COLS = "id,reference,email,ig_handle,email_key,ig_key,draw_status,duplicate_of,duplicate_reason,community_status,community_match,community_matched_at,whatsapp_verified,whatsapp_verified_at,whatsapp_note,note,entered_at,confirmed_at,created_at";

async function load(db: Parameters<Parameters<typeof withAdmin>[1]>[0]["db"], key: string) {
  const { data: g } = await db.from("giveaways").select("id,key,name,status,entry_mode,close_rule,closes_at,opens_at,prize,prize_confirmed,approved_at,prizes").eq("key", key).maybeSingle();
  if (!g) return null;
  const { data: counts } = await db.from("community_follower_counts").select("id,followers,as_at,note,recorded_at").eq("channel", "whatsapp").order("as_at", { ascending: false }).limit(200);
  const close = (g as G).close_rule ? resolveClose((g as G).close_rule!, (counts ?? []) as FollowerRecord[]) : null;
  return { g: g as G & Record<string, unknown>, counts: (counts ?? []) as (FollowerRecord & { id: number; note: string | null; recorded_at: string })[], close };
}
const subscribers = async (db: Parameters<Parameters<typeof withAdmin>[1]>[0]["db"]) => ((await db.from("subscribers").select("email,status").limit(100000)).data ?? []) as { email: string; status: string | null }[];

export async function GET(req: Request) {
  return withAdmin(req, async ({ db }) => {
    const key = new URL(req.url).searchParams.get("key") || COMMUNITY_DRAW_RECORD.key;
    const L = await load(db, key);
    if (!L) return NextResponse.json({ exists: false, template: { key: COMMUNITY_DRAW_RECORD.key, name: COMMUNITY_DRAW_RECORD.name, prizes: COMMUNITY_DRAW_RECORD.prizes, rule: COMMUNITY_DRAW_RECORD.close_rule } });
    const { data: entries } = await db.from("giveaway_entries").select(ENTRY_COLS).eq("giveaway_id", L.g.id).order("created_at", { ascending: false }).limit(2000);
    const { data: draws } = await db.from("giveaway_draws").select("id,prize_key,winner_entry_id,eligible_count,randomness,drawn_at,notified_at,fulfilment").eq("giveaway_id", L.g.id).order("drawn_at", { ascending: true }).limit(20);
    const E = (entries ?? []) as EntryRow[]; const n = (s: string) => E.filter((e) => e.draw_status === s).length;
    return NextResponse.json({
      exists: true, giveaway: L.g, entries: E, draws: draws ?? [], followerCounts: L.counts.slice(0, 20),
      close: L.close && L.g.close_rule ? { ...L.close, summary: closeSummary(L.close, L.g.close_rule), open: entriesOpen(L.close.closesAt) } : null,
      counts: { total: E.length, pending: n("pending"), confirmed: n("confirmed"), missing_info: n("missing_info"), duplicate: n("duplicate") },
    });
  });
}

type Body = { action?: string; id?: string; key?: string; handle?: unknown; email?: unknown; note?: unknown; verified?: unknown; followers?: unknown; asAt?: unknown; enteredAt?: unknown };
export async function POST(req: Request) {
  return withAdmin(req, async ({ db, userId }) => {
    const b = (await req.json().catch(() => null)) as Body | null; if (!b?.action) return bad("Invalid request.");
    const key = typeof b.key === "string" && b.key ? b.key : COMMUNITY_DRAW_RECORD.key;

    if (b.action === "create") {
      const { data: cur } = await db.from("giveaways").select("id").eq("key", COMMUNITY_DRAW_RECORD.key).maybeSingle(); if (cur) return bad("The Community Draw already exists.", 409);
      const { error } = await db.from("giveaways").insert({ ...COMMUNITY_DRAW_RECORD }); if (error) return bad("Could not create the draw.", 500);
      await audit(db, userId, "community_draw.create", COMMUNITY_DRAW_RECORD.key); return NextResponse.json({ ok: true });
    }
    const L = await load(db, key); if (!L) return bad("Create the Community Draw first.", 404);
    const { g } = L;
    if (g.entry_mode !== "admin") return bad("This giveaway takes entries on its public page, not here.", 409);

    if (b.action === "prize_confirm") {
      if (g.status !== "draft") return bad("The prizes are fixed once the draw is approved.", 409);
      const v = (b as { confirmed?: boolean }).confirmed === true; await db.from("giveaways").update({ prize_confirmed: v }).eq("id", g.id); await audit(db, userId, "community_draw.prize_confirm", key, { confirmed: v }); return NextResponse.json({ ok: true });
    }
    if (b.action === "approve") {
      if (g.status !== "draft") return bad("Already approved.", 409);
      const { data: full } = await db.from("giveaways").select("prize,prize_confirmed,terms,opens_at,closes_at").eq("id", g.id).maybeSingle();
      const blockers = approvalBlockers(full as never); if (blockers.length) return NextResponse.json({ ok: false, blockers }, { status: 409 });
      await db.from("giveaways").update({ status: "approved", approved_at: new Date().toISOString() }).eq("id", g.id); await audit(db, userId, "community_draw.approve", key); return NextResponse.json({ ok: true });
    }
    if (b.action === "followers_record") {
      const followers = Number(b.followers); if (!Number.isInteger(followers) || followers < 0 || followers > 10_000_000) return bad("The follower count must be a whole number.");
      const asAt = typeof b.asAt === "string" && b.asAt ? new Date(b.asAt) : new Date(); if (Number.isNaN(asAt.getTime()) || asAt.getTime() > Date.now() + 5 * 60_000) return bad("The date the count was true cannot be in the future.");
      const { error } = await db.from("community_follower_counts").insert({ followers, as_at: asAt.toISOString(), note: cleanText(b.note, 300), recorded_by: `admin:${userId}` }); if (error) return bad("Could not record the count.", 500);
      const { data: cfg } = await db.from("site_content").select("value").eq("key", "config.community").maybeSingle();
      const merged = parseCommunityConfig({ ...(cfg?.value as object ?? {}), whatsappFollowers: followers }); if (merged.ok) await db.from("site_content").upsert({ key: "config.community", value: merged.value, updated_at: new Date().toISOString() }, { onConflict: "key" });
      const after = await load(db, key); if (after?.close && g.status !== "drawn") await db.from("giveaways").update({ closes_at: after.close.closesAt }).eq("id", g.id);
      await audit(db, userId, "community_draw.followers", key, { followers }); return NextResponse.json({ ok: true });
    }

    if (b.action === "entry_check") {
      // Dry run for the add form: what we would find, before anything is saved. Never writes.
      const handleRaw = typeof b.handle === "string" ? b.handle.trim() : "", emailRaw = typeof b.email === "string" ? b.email.trim() : "";
      const igKey = handleRaw ? normaliseHandle(handleRaw) : null, emailKey = emailRaw ? normaliseEmail(emailRaw) : null;
      const { data: ex } = await db.from("giveaway_entries").select("id,reference,email_key,ig_key,draw_status").eq("giveaway_id", g.id).limit(5000);
      const dup = findDuplicate({ emailKey, igKey }, (ex ?? []) as never); const look = communityLookup(emailKey, emailKey ? await subscribers(db) : []);
      return NextResponse.json({ ok: true, handleValid: handleRaw ? Boolean(igKey) : null, emailValid: emailRaw ? Boolean(emailKey) : null, missing: [!igKey && "Instagram username", !emailKey && "email address"].filter(Boolean), duplicate: dup ? { reference: dup.reference, reason: dup.reason, status: dup.draw_status } : null, community: { onList: look.onList, status: look.status } });
    }
    if (b.action === "entry_add") {
      if (!["draft", "approved"].includes(g.status)) return bad("Entries can no longer be added to this giveaway.", 409);
      const handleRaw = typeof b.handle === "string" ? b.handle.trim() : "", emailRaw = typeof b.email === "string" ? b.email.trim() : "";
      if (!handleRaw && !emailRaw) return bad("Enter the Instagram username, the email address, or both.");
      const igKey = handleRaw ? normaliseHandle(handleRaw) : null; if (handleRaw && !igKey) return bad("That does not look like an Instagram username.");
      const emailKey = emailRaw ? normaliseEmail(emailRaw) : null; if (emailRaw && !emailKey) return bad("That does not look like an email address.");
      const enteredAt = typeof b.enteredAt === "string" && b.enteredAt ? new Date(b.enteredAt) : new Date(); if (Number.isNaN(enteredAt.getTime())) return bad("Invalid entry date.");
      if (L.close && enteredAt.getTime() >= Date.parse(L.close.closesAt)) return bad("Entries are closed, so this one cannot be added.", 409);
      const { data: ex } = await db.from("giveaway_entries").select("id,reference,email_key,ig_key,draw_status").eq("giveaway_id", g.id).limit(5000);
      const dup = findDuplicate({ emailKey, igKey }, (ex ?? []) as never);
      const look = communityLookup(emailKey, emailKey ? await subscribers(db) : []); const matched = look.onList;
      const reference = newEntryReference();
      const row = (status: string, dupOf: string | null) => ({
        giveaway_id: g.id, reference, route: "instagram", ig_handle: igKey, ig_key: igKey, email_key: emailKey,
        email: dupOf ? `${reference.toLowerCase()}@duplicate.invalid` : emailKey ?? `${reference.toLowerCase()}@missing.invalid`,
        draw_status: status, duplicate_of: dupOf, duplicate_reason: dupOf ? (dup?.reason ?? null) : null, community_status: look.status, status: LEGACY[status], community_match: matched, community_matched_at: matched ? new Date().toISOString() : null,
        note: cleanText(b.note, 300), entered_at: enteredAt.toISOString(),
      });
      let status = dup ? "duplicate" : baseStatus({ emailKey, igKey }); let ins = await db.from("giveaway_entries").insert(row(status, dup?.reference ?? null)).select("reference").maybeSingle();
      if (ins.error && (ins.error as { code?: string }).code === "23505" && !dup) {   // a concurrent entry won the race: this one is the duplicate
        const { data: again } = await db.from("giveaway_entries").select("id,reference,email_key,ig_key,draw_status").eq("giveaway_id", g.id).limit(5000);
        const d2 = findDuplicate({ emailKey, igKey }, (again ?? []) as never); status = "duplicate"; ins = await db.from("giveaway_entries").insert(row(status, d2?.reference ?? null)).select("reference").maybeSingle();
      }
      if (ins.error) return bad("Could not record the entry.", 500);
      await audit(db, userId, "community_draw.entry_add", key, { reference, status }); return NextResponse.json({ ok: true, reference, status, duplicateOf: dup?.reference ?? null, duplicateReason: dup?.reason ?? null, communityMatch: matched, communityStatus: look.status });
    }

    const eid = typeof b.id === "string" && UUID.test(b.id) ? b.id : null;
    const getE = async () => (eid ? ((await db.from("giveaway_entries").select(ENTRY_COLS).eq("id", eid).eq("giveaway_id", g.id).maybeSingle()).data as EntryRow | null) : null);
    const locked = g.status === "drawn" || g.status === "closed";
    if (["entry_update", "entry_whatsapp", "entry_recheck", "entry_confirm", "entry_unconfirm"].includes(b.action)) {
      if (g.status === "drawn") return bad("The draw has been made, so entries can no longer change.", 409);
      const e = await getE(); if (!e) return bad("Entry not found.", 404);
      if (e.draw_status === "duplicate" && b.action !== "entry_update") return bad("This entry is a duplicate and cannot be confirmed.", 409);
      const patch: Record<string, unknown> = {};
      const setStatus = (s: string) => { patch.draw_status = s; patch.status = LEGACY[s]; if (s !== "confirmed") patch.confirmed_at = null; };
      if (b.action === "entry_update") {
        if (e.draw_status === "duplicate") return bad("A duplicate cannot be edited. Add a new entry if it was a different person.", 409);
        const handleRaw = typeof b.handle === "string" ? b.handle.trim() : e.ig_handle ?? "", emailRaw = typeof b.email === "string" ? b.email.trim() : e.email_key ?? "";
        const igKey = handleRaw ? normaliseHandle(handleRaw) : null; if (handleRaw && !igKey) return bad("That does not look like an Instagram username.");
        const emailKey = emailRaw ? normaliseEmail(emailRaw) : null; if (emailRaw && !emailKey) return bad("That does not look like an email address.");
        const { data: ex } = await db.from("giveaway_entries").select("id,reference,email_key,ig_key,draw_status").eq("giveaway_id", g.id).limit(5000);
        const dup = findDuplicate({ emailKey, igKey }, (ex ?? []) as never, e.id); if (dup) return bad(`That matches an existing entry (${dup.reference}), so it would be a duplicate.`, 409);
        const look = communityLookup(emailKey, emailKey ? await subscribers(db) : []); const matched = look.onList;
        Object.assign(patch, { ig_handle: igKey, ig_key: igKey, email_key: emailKey, email: emailKey ?? `${e.reference.toLowerCase()}@missing.invalid`, community_status: look.status, community_match: matched, community_matched_at: matched ? new Date().toISOString() : null });
        if (typeof b.note === "string") patch.note = cleanText(b.note, 300);
        setStatus(baseStatus({ emailKey, igKey }));
      } else if (b.action === "entry_recheck") {
        const look = communityLookup(e.email_key, e.email_key ? await subscribers(db) : []); Object.assign(patch, { community_match: look.onList, community_status: look.status, community_matched_at: look.onList ? new Date().toISOString() : null });
      } else if (b.action === "entry_whatsapp") {
        const v = b.verified === true; Object.assign(patch, { whatsapp_verified: v, whatsapp_verified_at: v ? new Date().toISOString() : null, whatsapp_note: cleanText(b.note, 300) });
        if (!v && e.draw_status === "confirmed") setStatus("pending");
        // One tap: ticking the box on an otherwise complete entry confirms it. Unticking takes it back to pending.
        if (v && (e.draw_status === "pending") && !locked && !confirmBlockers({ emailKey: e.email_key, igKey: e.ig_key, whatsappVerified: true }).length) { setStatus("confirmed"); patch.confirmed_at = new Date().toISOString(); }
      } else if (b.action === "entry_confirm") {
        const blockers = confirmBlockers({ emailKey: e.email_key, igKey: e.ig_key, whatsappVerified: e.whatsapp_verified });
        if (blockers.length) return NextResponse.json({ ok: false, blockers }, { status: 409 });
        if (locked) return bad("Entries are locked.", 409); setStatus("confirmed"); patch.confirmed_at = new Date().toISOString();
      } else if (b.action === "entry_unconfirm") setStatus(baseStatus({ emailKey: e.email_key, igKey: e.ig_key }));
      const { error } = await db.from("giveaway_entries").update(patch).eq("id", e.id); if (error) return bad((error as { code?: string }).code === "23505" ? "That matches an existing entry." : "Could not save.", (error as { code?: string }).code === "23505" ? 409 : 500);
      await audit(db, userId, `community_draw.${b.action}`, key, { reference: e.reference }); return NextResponse.json({ ok: true });
    }

    if (b.action === "draw") {
      if (g.status === "drawn") return bad("The prizes have already been drawn. Redraws are not allowed.", 409);
      if (g.status === "draft" || !g.approved_at) return bad("Approve the giveaway first (it needs a confirmed prize and full terms).", 409);
      if (!L.close) return bad("This giveaway has no closing rule.", 409);
      if (L.close.state === "awaiting_count") return bad("Record the follower count first so the closing date is settled.", 409);
      if (entriesOpen(L.close.closesAt)) return bad("Entries have not closed yet.", 409);
      const { data: all } = await db.from("giveaway_entries").select(ENTRY_COLS).eq("giveaway_id", g.id).limit(5000);
      const r = drawTwo((all ?? []) as EntryRow[]); if (!r) return bad("Two confirmed entries are needed to draw both prizes.", 409);
      const rows = r.winners.map((w) => ({ giveaway_id: g.id, eligible_count: r.eligible, winner_entry_id: w.entry.id, prize_key: w.prize.key, randomness: w.proof, drawn_by: `admin:${userId}` }));
      const { error } = await db.from("giveaway_draws").insert(rows); if (error) return bad("Could not record the draw.", 500);
      await db.from("giveaways").update({ status: "drawn", closes_at: L.close.closesAt }).eq("id", g.id);
      await audit(db, userId, "community_draw.draw", key, { eligible: r.eligible, prizes: PRIZES.map((p) => p.key) }); return NextResponse.json({ ok: true, eligible: r.eligible });
    }
    if (b.action === "draw_update") {
      const patch: Record<string, unknown> = {}; const f = (b as { fulfilment?: string }).fulfilment, pk = (b as { prize?: string }).prize;
      if (f && ["not_started", "contacted", "address_received", "dispatched", "delivered", "forfeited"].includes(f)) patch.fulfilment = f;
      if ((b as { notified?: boolean }).notified) patch.notified_at = new Date().toISOString();
      if (!pk || !Object.keys(patch).length) return bad("Nothing to update.");
      await db.from("giveaway_draws").update(patch).eq("giveaway_id", g.id).eq("prize_key", pk); await audit(db, userId, "community_draw.draw_update", key, { prize: pk, ...patch }); return NextResponse.json({ ok: true });
    }
    return bad("Unknown action.");
  });
}
