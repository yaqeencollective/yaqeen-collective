import { NextResponse } from "next/server";
import { audit, bad, withAdmin, type AdminDb } from "@/lib/admin-route";
import { buildHandlers, loadContentCatalogue, loadContentLibrary } from "@/lib/agents/workflows";
import { regenerateSection } from "@/lib/agents/regenerate";
import { approvalBlockers, batchEligible, canMove, claimFlags, eligibleForExport, exportManifest, parseContentOp, platformVersions, type Item } from "@/lib/acquisition/content";
import { canAdvance, checkOutreach, legacyStatus, parseCreatorOp, validateProspect } from "@/lib/acquisition/creators";
import { saveProspect } from "@/lib/acquisition/creator-store";
import { enqueue, processQueue } from "@/lib/agents/queue";

/**
 * Content calendar and creator CRM (Part 2A). Records, drafts and approvals only: nothing here posts, messages or pays anyone.
 * Every response is admin-only (withAdmin), every write is audited, and the database enforces the same rules again (migration 022).
 */
async function soft<T>(q: PromiseLike<{ data: T[] | null; error: unknown }>): Promise<{ rows: T[]; ready: boolean }> {
  const r = await q;
  return r.error ? { rows: [], ready: false } : { rows: r.data ?? [], ready: true };
}
const today = () => new Date().toISOString().slice(0, 10);

export async function GET(req: Request) {
  return withAdmin(req, async ({ db }: { db: AdminDb }) => {
    const [items, settings, creators, connections, terms, contacts] = await Promise.all([
      soft<Record<string, unknown>>(db.from("content_items").select("*").neq("stage", "archived").order("publish_on", { ascending: true, nullsFirst: false }).limit(300)),
      soft<Record<string, unknown>>(db.from("acquisition_settings").select("*").limit(1)),
      soft<Record<string, unknown>>(db.from("creators").select("id,code,name,platform,handle,status,stage,kind,profile_url,business_contact,contact_channel,relationship,proposed_collaboration,suggested_product,opportunity,evidence,unavailable,researched_on,follow_up_on,outreach_draft,outreach_approved_at,notes,gifted_item,commission_bps,created_at").order("created_at", { ascending: false }).limit(500)),
      soft<Record<string, unknown>>(db.from("social_connections").select("platform,status,account_label,note")),
      soft<Record<string, unknown>>(db.from("affiliate_terms").select("id,creator_id,commission_bps,window_days,discount_code,status,approved_at").limit(500)),
      soft<Record<string, unknown>>(db.from("creator_contacts").select("id,creator_id,direction,channel,summary,occurred_on").order("occurred_on", { ascending: false }).limit(500)),
    ]);
    const catalogue = await loadContentCatalogue(db).catch(() => []);
    const withBlockers = items.rows.map((r) => {
      const it = r as unknown as Item;
      return { ...r, blockers: ["ready_for_review", "draft", "idea", "awaiting_assets", "in_production"].includes(it.stage) ? approvalBlockers(it, catalogue) : [], versions: platformVersions(it) };
    });
    return NextResponse.json({
      ready: items.ready && settings.ready && creators.ready,
      migration: items.ready ? "applied" : "not_applied",
      items: withBlockers, settings: settings.rows[0] ?? null, creators: creators.rows, connections: connections.rows, terms: terms.rows, contacts: contacts.rows,
      products: catalogue.map((p) => ({ handle: p.handle, title: p.title, status: p.status })),
    });
  });
}

export async function POST(req: Request) {
  return withAdmin(req, async ({ db, userId }: { db: AdminDb; userId: string }) => {
    const body = await req.json().catch(() => null);
    const op = typeof body?.op === "string" ? body.op : "";
    if (op.startsWith("creator.")) return creatorOp(db, userId, body);
    return contentOp(db, userId, body);
  });
}

async function event(db: AdminDb, itemId: string, action: string, by: string, extra: { from?: string; to?: string; note?: string } = {}) {
  await db.from("content_approval_events").insert({ item_id: itemId, action, from_stage: extra.from ?? null, to_stage: extra.to ?? null, by_user: by, note: extra.note ?? null });
}

async function contentOp(db: AdminDb, userId: string, body: unknown): Promise<Response> {
  const p = parseContentOp(body);
  if (!p.ok) return bad(p.error);
  const o = p.value;
  const by = `admin:${userId}`;
  if (o.op === "settings.weights") {
    const { error } = await db.from("acquisition_settings").update({ pillar_weights: o.weights, weekly_target: o.weeklyTarget, updated_at: new Date().toISOString() }).eq("id", true);
    if (error) return bad("Could not save.", 500);
    await audit(db, userId, "acquisition.weights", "settings", { weeklyTarget: o.weeklyTarget });
    return NextResponse.json({ ok: true });
  }
  if (o.op === "settings.ramadan") {
    const { error } = await db.from("acquisition_settings").update({ ramadan_start: o.start, eid_al_fitr: o.eid, dates_confirmed: o.confirmed, dates_note: o.note, updated_at: new Date().toISOString() }).eq("id", true);
    if (error) return bad("Could not save.", 500);
    await audit(db, userId, "acquisition.ramadan_dates", "settings", { confirmed: o.confirmed });
    return NextResponse.json({ ok: true });
  }

  const catalogue = await loadContentCatalogue(db).catch(() => []);
  const library = await loadContentLibrary(db).catch(() => []);

  if (o.op === "item.create") {
    const base = { ...o.fields, stage: "idea", source: "manual", updated_by: by } as Record<string, unknown>;
    const flags = claimFlags({ hook: null, script: null, caption: null, cta: null, on_screen_text: [], asset_ids: [], product_handles: [], ...base } as never, catalogue, library);
    const { data, error } = await db.from("content_items").insert({ ...base, flags }).select("id").maybeSingle();
    if (error || !data) return bad("Could not save.", 500);
    await audit(db, userId, "content.create", data.id);
    return NextResponse.json({ ok: true, id: data.id, flags });
  }

  if (o.op === "item.batch_approve") {
    const { data } = await db.from("content_items").select("*").in("id", o.ids);
    const rows = (data ?? []) as Item[];
    const { eligible, skipped } = batchEligible(rows, catalogue);
    for (const id of eligible) {
      const { error } = await db.from("content_items").update({ stage: "approved", approved_by: by, approved_at: new Date().toISOString(), updated_by: by }).eq("id", id).eq("stage", "ready_for_review");
      if (error) skipped.push({ id, reason: "Could not save." }); else await event(db, id, "approve", by, { from: "ready_for_review", to: "approved", note: "Batch approval" });
    }
    await audit(db, userId, "content.batch_approve", `${eligible.length} items`, { skipped: skipped.length });
    return NextResponse.json({ ok: true, approved: eligible.length - skipped.filter((s) => eligible.includes(s.id)).length, skipped });
  }

  const { data: row } = await db.from("content_items").select("*").eq("id", o.id).maybeSingle();
  if (!row) return bad("Unknown item.", 404);
  const it = row as Item & { id: string; publish_state: Item["publish_state"] };
  const set = async (patch: Record<string, unknown>, cond?: { stage?: string }) => {
    let q = db.from("content_items").update({ ...patch, updated_by: by }).eq("id", it.id);
    if (cond?.stage) q = q.eq("stage", cond.stage);
    const { data, error } = await q.select("id").maybeSingle();
    return !error && !!data;
  };

  switch (o.op) {
    case "item.edit": {
      const merged = { ...it, ...o.fields } as Item;
      const flags = claimFlags(merged, catalogue, library);
      if (!(await set({ ...o.fields, flags }))) return bad("Could not save.", 500);
      await audit(db, userId, "content.edit", it.id, { fields: Object.keys(o.fields) });
      return NextResponse.json({ ok: true, flags });
    }
    case "item.regenerate": {
      // One field, one small model call. The result is returned for the founder to read; it is not saved until they save it, and an approved item cannot be regenerated.
      if (it.stage === "approved" || it.stage === "scheduled" || it.stage === "published") return bad("Move it back to draft before changing it.");
      const r = await regenerateSection(db, it as never, o.section, catalogue, library, { note: o.note ?? undefined });
      if (!r.ok) return bad(r.error, 409);
      await audit(db, userId, "content.regenerate", it.id, { section: o.section, costPence: r.costPence, runId: r.runId });
      return NextResponse.json({ ok: true, section: o.section, text: r.text, flags: r.flags, costPence: r.costPence });
    }
    case "item.stage": {
      if (["approved", "scheduled", "published"].includes(o.to)) return bad("Use the approval, export and posting steps for that.");
      const v = canMove(it, o.to, catalogue);
      if (!v.ok) return bad(v.reason, 409);
      if (!(await set({ stage: o.to }))) return bad("Could not save.", 500);
      await audit(db, userId, "content.stage", it.id, { from: it.stage, to: o.to });
      return NextResponse.json({ ok: true });
    }
    case "item.approve":
    case "item.religious_approve": {
      const religiousStep = o.op === "item.religious_approve";
      if (it.religious && !religiousStep) return bad("Religious content is approved with its sources checked: use the religious approval.", 409);
      if (!it.religious && religiousStep) return bad("This item is not marked religious.", 409);
      if (o.op === "item.approve" && !o.acknowledge) return bad("Confirm you have read it in full.", 400);
      const nowIso = new Date().toISOString();
      // The database clears religious approval on any non-approved write, so it is set in the same update that approves.
      const v = canMove({ ...it, religious_approved_at: religiousStep ? nowIso : it.religious_approved_at }, "approved", catalogue);
      if (!v.ok) return bad(v.reason, 409);
      const ok = await set({ stage: "approved", approved_by: by, approved_at: nowIso, ...(religiousStep ? { religious_approved_at: nowIso } : {}) }, { stage: "ready_for_review" });
      if (!ok) return bad("Could not approve: it changed, reload and check it again.", 409);
      await event(db, it.id, religiousStep ? "religious_approve" : "approve", by, { from: "ready_for_review", to: "approved" });
      await audit(db, userId, religiousStep ? "content.religious_approve" : "content.approve", it.id);
      return NextResponse.json({ ok: true });
    }
    case "item.reject": {
      if (!(await set({ stage: "draft" }))) return bad("Could not save.", 500);
      await event(db, it.id, "reject", by, { from: it.stage, to: "draft", note: o.note });
      await audit(db, userId, "content.reject", it.id);
      return NextResponse.json({ ok: true });
    }
    case "item.reschedule": {
      if (it.stage === "scheduled") return bad("A platform scheduled this post. Change it there, then record the new confirmation.", 409);
      if (!(await set({ publish_on: o.publishOn }))) return bad("Could not save.", 500);
      await event(db, it.id, "reschedule", by, { note: o.publishOn });
      return NextResponse.json({ ok: true });
    }
    case "item.export": {
      if (!eligibleForExport(it)) return bad("Only approved items can be exported.", 409);
      const files = it.asset_ids;
      if (it.publish_state === "none") await set({ publish_state: "exported" });
      await event(db, it.id, "export", by);
      await audit(db, userId, "content.export", it.id);
      return NextResponse.json({ ok: true, manifest: exportManifest(it as never, files) });
    }
    case "item.manual_post": {
      if (!["approved", "scheduled"].includes(it.stage)) return bad("Approve it first.", 409);
      if (it.publish_state === "none") return bad("Export it first, then record when you posted it.", 409);
      if (o.postedOn > today()) return bad("That date is in the future.");
      if (!(await set({ publish_state: "manually_posted", published_on: o.postedOn, stage: "published" }))) return bad("Could not save.", 500);
      await event(db, it.id, "manual_post", by, { from: it.stage, to: "published", note: `Posted by hand on ${o.postedOn}` });
      await audit(db, userId, "content.manual_post", it.id);
      return NextResponse.json({ ok: true });
    }
    case "item.confirm_platform": {
      const platforms = it.platform === "both" ? ["instagram", "tiktok"] : [it.platform];
      const { data: conns } = await db.from("social_connections").select("platform,status").in("platform", platforms);
      if (!((conns ?? []) as { status: string }[]).some((c) => c.status === "connected")) return bad("No platform connection is set up, so no platform can confirm anything. Export the item and post it by hand.", 409);
      if (!["approved", "scheduled"].includes(it.stage)) return bad("Approve it first.", 409);
      const future = !!it.publish_on && it.publish_on > today();
      if (!(await set({ publish_state: "platform_confirmed", platform_ref: o.platformRef, stage: future ? "scheduled" : "published", ...(future ? {} : { published_on: today() }) }))) return bad("Could not save.", 500);
      await event(db, it.id, "platform_confirm", by, { note: o.platformRef });
      await audit(db, userId, "content.platform_confirm", it.id);
      return NextResponse.json({ ok: true });
    }
  }
  return bad("Unknown action.");
}

const CONTACT_SOURCE = /contact|e-?mail|booking|business|enquir/i;

async function creatorOp(db: AdminDb, userId: string, body: unknown): Promise<Response> {
  const p = parseCreatorOp(body);
  if (!p.ok) return bad(p.error);
  const o = p.value;
  const by = `admin:${userId}`;

  if (o.op === "creator.discover") {
    const now = new Date();
    const q = await enqueue(db, { agentKey: "creators", workflow: "creator_shortlist", kind: "manual", idempotencyKey: `manual:creators:discover:${now.toISOString().slice(0, 16)}`, runAfter: now, payload: { seeds: o.seeds }, maxAttempts: 1 });
    if (!q.created) return bad("A discovery run was just requested. Give it a minute.", 409);
    const res = await processQueue(db, buildHandlers(db, { ownerEmail: process.env.ADMIN_ALERT_EMAIL || "" }), { worker: `admin-${userId.slice(0, 8)}`, now, limit: 1 });
    await audit(db, userId, "creator.discover", "creators", { pages: o.seeds.length, ...res });
    if (res.blocked) { const { data: j } = await db.from("ai_jobs").select("last_error").eq("id", q.id).maybeSingle(); return NextResponse.json({ ok: false, blocked: true, error: j?.last_error ?? "Blocked." }, { status: 409 }); }
    return NextResponse.json({ ok: res.succeeded > 0, ...res });
  }
  if (o.op === "creator.add") {
    const v = validateProspect(o.prospect, today());
    if (!v.ok) return bad(v.errors.join(" "));
    const c = v.value;
    const saved = await saveProspect(db, c);
    if (!saved.ok) return bad(saved.duplicate ? "Already in the list (same platform and handle, or same profile)." : "Could not save.", saved.duplicate ? 409 : 500);
    const data = { id: saved.id }; const key = saved.key;
    await audit(db, userId, "creator.add", data.id, { dedupe: key });
    return NextResponse.json({ ok: true, id: data.id });
  }

  const { data: c } = await db.from("creators").select("*").eq("id", o.id).maybeSingle();
  if (!c) return bad("Unknown creator.", 404);
  const evidence = (Array.isArray(c.evidence) ? c.evidence : []) as { note: string }[];

  switch (o.op) {
    case "creator.stage": {
      const [terms, contacts, gifts] = await Promise.all([
        db.from("affiliate_terms").select("id").eq("creator_id", c.id).eq("status", "approved").limit(1),
        db.from("creator_contacts").select("id").eq("creator_id", c.id).eq("direction", "outbound").limit(1),
        db.from("gift_proposals").select("id").eq("creator_id", c.id).in("status", ["approved", "shipped", "delivered"]).limit(1),
      ]);
      const verdict = canAdvance({ stage: c.stage, hasEvidence: evidence.length >= 2, hasContact: !!c.business_contact, hasOutreachDraft: !!c.outreach_draft, hasApprovedTerms: (terms.data ?? []).length > 0, hasContactRecord: (contacts.data ?? []).length > 0, hasApprovedGift: (gifts.data ?? []).length > 0 }, o.to);
      if (!verdict.ok) return bad(verdict.reason, 409);
      if (o.to === "approved_for_outreach" && !c.outreach_approved_at) return bad("Approve the outreach draft first.", 409);
      const { error } = await db.from("creators").update({ stage: o.to, status: legacyStatus(o.to), updated_at: new Date().toISOString() }).eq("id", c.id);
      if (error) return bad("Could not save.", 500);
      await audit(db, userId, "creator.stage", c.id, { from: c.stage, to: o.to });
      return NextResponse.json({ ok: true });
    }
    case "creator.edit": {
      const { error } = await db.from("creators").update({ ...o.fields, updated_at: new Date().toISOString() }).eq("id", c.id);
      if (error) return bad("Could not save.", 500);
      await audit(db, userId, "creator.edit", c.id, { fields: Object.keys(o.fields) });
      return NextResponse.json({ ok: true });
    }
    case "creator.contact": {
      // Recording a message the founder sent or received. The system never sends: this is the founder's own log.
      const { error } = await db.from("creator_contacts").insert({ creator_id: c.id, direction: o.direction, channel: o.channel, summary: o.summary, occurred_on: o.occurredOn, recorded_by: by });
      if (error) return bad("Could not save.", 500);
      await audit(db, userId, "creator.contact_logged", c.id, { direction: o.direction, channel: o.channel });
      return NextResponse.json({ ok: true });
    }
    case "creator.draft": {
      const check = checkOutreach(o.draft, { creatorKind: c.kind ?? "other", relationship: c.relationship ?? "cold", contactSource: evidence.some((e) => CONTACT_SOURCE.test(e.note)) });
      if (check.blockers.length) return NextResponse.json({ error: check.blockers[0], blockers: check.blockers, warnings: check.warnings }, { status: 422 });
      const stage = ["discovered", "research_required", "qualified"].includes(c.stage) ? "outreach_drafted" : c.stage;
      if (stage === "outreach_drafted" && evidence.length < 2) return bad("Add public source evidence first.", 409);
      const { error } = await db.from("creators").update({ outreach_draft: o.draft, outreach_approved_at: null, stage, status: legacyStatus(stage), updated_at: new Date().toISOString() }).eq("id", c.id);
      if (error) return bad("Could not save.", 500);
      await audit(db, userId, "creator.draft", c.id);
      return NextResponse.json({ ok: true, warnings: check.warnings });
    }
    case "creator.approve_outreach": {
      if (!c.outreach_draft) return bad("There is no draft to approve.", 409);
      const check = checkOutreach(c.outreach_draft, { creatorKind: c.kind ?? "other", relationship: c.relationship ?? "cold", contactSource: evidence.some((e) => CONTACT_SOURCE.test(e.note)) });
      if (check.blockers.length) return bad(check.blockers[0], 422);
      const { error } = await db.from("creators").update({ outreach_approved_at: new Date().toISOString(), stage: "approved_for_outreach", status: legacyStatus("approved_for_outreach"), updated_at: new Date().toISOString() }).eq("id", c.id);
      if (error) return bad("Could not save.", 500);
      await audit(db, userId, "creator.approve_outreach", c.id);
      // Approval records the decision only. The founder sends the message themselves and logs it; nothing is sent from here.
      return NextResponse.json({ ok: true, sent: false });
    }
  }
  return bad("Unknown action.");
}
