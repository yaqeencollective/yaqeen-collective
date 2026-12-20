import { NextResponse } from "next/server";
import { audit, bad, withAdmin, type AdminDb } from "@/lib/admin-route";
import { approve, reject } from "@/lib/agents/approvals";
import { composeDraft, isTestOrg, pipeline, qualify, type Evidence, type Opp } from "@/lib/outreach/crm";
import { parseOp } from "@/lib/outreach/ops";
import { submitDraft } from "@/lib/outreach/propose";
import { runModelDraft } from "@/lib/outreach/ai-run";
import { loadContentCatalogue } from "@/lib/agents/workflows";
import type { Ctx } from "@/lib/outreach/gate";
import { newToken, hashToken } from "@/lib/gift";

/**
 * Founder control of the sales and procurement CRM (roadmap 1C). Records, drafts and approvals only: NOTHING here sends an email.
 * Approving a draft records the decision; creating it in Gmail is a separate step that needs the mailbox connection.
 * Admin-only (withAdmin), every write audited, and migration 024 enforces admin-only access again in the database.
 */
const OWN = ["yaqeencollective.com"];
const OPT_OUT = "If you would rather not hear from us, reply STOP and we will not contact you again.";
const SENDER = "Yaqeen Collective";
async function soft<T>(q: PromiseLike<{ data: T[] | null; error: unknown }>) { const r = await q; return r.error ? { rows: [] as T[], ready: false } : { rows: r.data ?? [], ready: true }; }

export async function GET(req: Request) {
  return withAdmin(req, async ({ db }: { db: AdminDb }) => {
    const [orgs, contacts, evidence, opps, drafts, sup, quotes, supp, comms, approvals, links, leads, events] = await Promise.all([
      soft<Record<string, unknown>>(db.from("crm_organisations").select("id,name,segment,domain,status,qualification_score,next_action,next_action_on,updated_at").order("updated_at", { ascending: false }).limit(500)),
      soft<Record<string, unknown>>(db.from("crm_contacts").select("id,organisation_id,name,role,email,address_status,is_individual").limit(1000)),
      soft<Record<string, unknown>>(db.from("crm_evidence").select("id,organisation_id,fact,source_url,inferred,signal,retrieved_on").limit(2000)),
      soft<Record<string, unknown>>(db.from("crm_opportunities").select("id,organisation_id,title,stage,value_pence,actual_revenue_pence").limit(500)),
      soft<Record<string, unknown>>(db.from("crm_drafts").select("id,lane,organisation_id,to_address,subject,body,framework,claims,gate_blockers,gate_holds,status,approval_id,created_at").order("created_at", { ascending: false }).limit(100)),
      soft<Record<string, unknown>>(db.from("suppliers").select("id,name,country,website,product_fit,status,reliability_score,evidence_url").limit(200)),
      soft<Record<string, unknown>>(db.from("supplier_quotes").select("*").limit(1000)),
      soft<Record<string, unknown>>(db.from("crm_suppressions").select("value,reason").limit(2000)),
      soft<Record<string, unknown>>(db.from("crm_communications").select("id,organisation_id,direction,kind,subject,occurred_at").order("occurred_at", { ascending: false }).limit(300)),
      soft<Record<string, unknown>>(db.from("ai_approvals").select("id,status,action_hash,title,risk_level").in("agent_key", ["wholesale", "supplier"]).eq("status", "proposed").limit(100)),
      soft<Record<string, unknown>>(db.from("crm_landing_links").select("id,organisation_id,kind,headline,status,expires_at,views,gift_handle,gift_max_qty,created_at").order("created_at", { ascending: false }).limit(200)),
      soft<Record<string, unknown>>(db.from("crm_leads").select("id,link_id,organisation_id,kind,quantity,needed_by,message,contact_name,contact_email,status,created_at").order("created_at", { ascending: false }).limit(200)),
      soft<Record<string, unknown>>(db.from("crm_link_events").select("link_id,event").limit(5000)),
    ]);
    const eng: Record<string, { view: number; cta_open: number; form_start: number }> = {};
    for (const e of events.rows) { const id = String(e.link_id); (eng[id] ??= { view: 0, cta_open: 0, form_start: 0 })[e.event as "view"]++; }
    const testIds = new Set(orgs.rows.filter((r) => isTestOrg(r.name)).map((r) => String(r.id)));
    const realOpps = opps.rows.filter((r) => !testIds.has(String(r.organisation_id)));
    const o: Opp[] = realOpps.map((r) => ({ stage: r.stage as Opp["stage"], valuePence: (r.value_pence as number | null) ?? null, actualRevenuePence: (r.actual_revenue_pence as number | null) ?? null }));
    return NextResponse.json({ migration: orgs.ready ? "applied" : "not_applied", organisations: orgs.rows, contacts: contacts.rows, evidence: evidence.rows, opportunities: realOpps, testOrganisationIds: [...testIds], drafts: drafts.rows, suppliers: sup.rows, quotes: quotes.rows, suppressions: supp.rows, communications: comms.rows, approvals: approvals.rows, links: links.rows.map((l) => ({ ...l, engagement: eng[String(l.id)] ?? { view: 0, cta_open: 0, form_start: 0 } })), leads: leads.rows, pipeline: pipeline(o), sends: "disabled", gmail: "not_connected" });
  });
}

export async function POST(req: Request) {
  return withAdmin(req, async ({ db, userId }: { db: AdminDb; userId: string }) => {
    const parsed = parseOp(await req.json().catch(() => null)); if (!parsed.ok) return bad(parsed.error);
    const op = parsed.value; const dbErr = (m: string) => bad(/duplicate key|unique/i.test(m) ? "That record already exists (duplicate prevented)." : "Could not save. Check the details and try again.", /duplicate|unique/i.test(m) ? 409 : 400);
    switch (op.op) {
      case "add_org": { const { data, error } = await db.from("crm_organisations").insert({ name: op.name, segment: op.segment, domain: op.domain, website: op.website }).select("id").single(); if (error) return dbErr(error.message); await audit(db, userId, "crm.org.add", data.id, { name: op.name }); return NextResponse.json({ ok: true, id: data.id }); }
      case "add_evidence": {
        const { error } = await db.from("crm_evidence").insert({ organisation_id: op.organisationId, fact: op.fact, source_url: op.sourceUrl, signal: op.signal, inferred: op.inferred }); if (error) return dbErr(error.message);
        const { data: ev } = await db.from("crm_evidence").select("fact,source_url,inferred,signal").eq("organisation_id", op.organisationId);
        const q = qualify((ev ?? []).map((e: Record<string, unknown>) => ({ fact: String(e.fact), sourceUrl: String(e.source_url), inferred: e.inferred === true, signal: (e.signal as Evidence["signal"]) ?? undefined })));
        await db.from("crm_organisations").update({ qualification_score: q.score, status: q.status === "qualified" ? "qualified" : q.status === "disqualified" ? "disqualified" : "researched", updated_at: new Date().toISOString() }).eq("id", op.organisationId);
        await audit(db, userId, "crm.evidence.add", op.organisationId, {}); return NextResponse.json({ ok: true, qualification: q }); }
      case "add_contact": { const { data, error } = await db.from("crm_contacts").insert({ organisation_id: op.organisationId, name: op.name, role: op.role, email: op.email, address_status: op.addressStatus, is_individual: op.isIndividual, lawful_basis: op.lawfulBasis }).select("id").single(); if (error) return dbErr(error.message); await audit(db, userId, "crm.contact.add", data.id, {}); return NextResponse.json({ ok: true, id: data.id }); }
      case "add_opportunity": { const { data, error } = await db.from("crm_opportunities").insert({ organisation_id: op.organisationId, title: op.title, value_pence: op.valuePence }).select("id").single(); if (error) return dbErr(error.message); await audit(db, userId, "crm.opp.add", data.id, {}); return NextResponse.json({ ok: true, id: data.id }); }
      case "set_stage": { const closed = op.stage === "won" || op.stage === "lost"; const { error } = await db.from("crm_opportunities").update({ stage: op.stage, actual_revenue_pence: op.stage === "won" ? op.actualRevenuePence : null, lost_reason: op.stage === "lost" ? op.lostReason : null, closed_on: closed ? new Date().toISOString().slice(0, 10) : null }).eq("id", op.opportunityId); if (error) return dbErr(error.message); await audit(db, userId, "crm.opp.stage", op.opportunityId, { stage: op.stage }); return NextResponse.json({ ok: true }); }
      case "add_supplier": { const { data, error } = await db.from("suppliers").insert({ name: op.name, country: op.country, website: op.website, product_fit: op.productFit, evidence_url: op.evidenceUrl }).select("id").single(); if (error) return dbErr(error.message); await audit(db, userId, "crm.supplier.add", data.id, { name: op.name }); return NextResponse.json({ ok: true, id: data.id }); }
      case "add_quote": { const { data, error } = await db.from("supplier_quotes").insert({ supplier_id: op.supplierId, product_handle: op.productHandle, currency: op.currency, unit_price_minor: op.unitMinor, moq: op.moq, shipping_minor: op.shippingMinor, duty_bps: op.dutyBps, other_minor: op.otherMinor, fx_to_gbp: op.fxToGbp, lead_time_days: op.leadTimeDays, payment_terms: op.paymentTerms, sample_status: op.sampleStatus, quote_source: op.quoteSource }).select("id").single(); if (error) return dbErr(error.message); await audit(db, userId, "crm.quote.add", data.id, {}); return NextResponse.json({ ok: true, id: data.id }); }
      case "create_link": {
        const token = newToken(); const { data, error } = await db.from("crm_landing_links").insert({ token_hash: await hashToken(token), organisation_id: op.organisationId, contact_id: op.contactId, kind: op.kind, headline: op.headline, intro: op.intro, featured_handles: op.featuredHandles, gift_handle: op.giftHandle, gift_max_qty: op.giftMaxQty, qty_options: op.qtyOptions, expires_at: new Date(Date.now() + op.days * 86_400_000).toISOString() }).select("id").single();
        if (error) return dbErr(error.message); await audit(db, userId, "crm.link.create", data.id, { kind: op.kind, gift: Boolean(op.giftHandle) });
        const site = (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/$/, ""); return NextResponse.json({ ok: true, id: data.id, url: `${site}/o/${token}`, note: "Copy this link now. For safety it is shown only once." }); }
      case "supplier_draft": {
        const [{ data: sup }, { data: blocked }, { data: live }] = await Promise.all([db.from("suppliers").select("id,name,product_fit,evidence_url,website").eq("id", op.supplierId).maybeSingle(), db.from("crm_suppressions").select("value"), db.from("crm_drafts").select("to_address,status").eq("supplier_id", op.supplierId).in("status", ["pending", "approved"])]);
        if (!sup) return bad("Supplier not found.", 404);
        const dom = op.toEmail.split("@")[1]; const url = sup.evidence_url && /^https?:\/\//.test(sup.evidence_url) ? sup.evidence_url : null;
        const evidence: Evidence[] = url && sup.product_fit ? [{ fact: String(sup.product_fit).slice(0, 380), sourceUrl: url, inferred: /UNVERIFIED/i.test(sup.product_fit), signal: undefined }] : [];
        let d = composeDraft({ framework: op.framework, contactName: op.contactName, orgName: sup.name, senderName: SENDER, ownDomain: OWN[0], optOutLine: OPT_OUT, evidence, ask: op.ask, product: op.product, qty: op.qty ?? undefined, targetPriceNote: op.negotiationNote ?? undefined });
        if (d.error) return bad(d.error);
        let aiCost = 0; let aiNote: string | null = null;
        if (op.useModel) {
          const m = await runModelDraft(db, { organisation: { name: sup.name, segment: "supplier", website: sup.website ?? null }, contact: { name: op.contactName, role: null }, evidence: evidence.filter((e) => !e.inferred).map((e, i) => ({ ...e, id: `e${i + 1}` })),
            products: [{ handle: op.product.toLowerCase().replace(/[^a-z0-9]+/g, "-"), title: op.product, note: "" }], previous: [], upcoming: [], ask: `${op.ask}${op.qty ? ` Quantity of interest: ${op.qty}.` : ""}${op.negotiationNote ? ` Their quotation: ${op.negotiationNote}.` : ""}`, framework: op.framework, lane: "supplier" }, "supplier");
          if (!m.ok) return bad(`The AI draft was not created (${m.reason}): ${m.message} You can create the template draft instead.`, 409);
          d = { subject: m.subject, body: [m.body, "", `Kind regards,\n${SENDER}`].join("\n"), claims: m.claims }; aiCost = m.costPence; aiNote = m.why;
        }
        const ctx: Ctx = { ownDomains: OWN, suppressed: new Set((blocked ?? []).map((x: { value: string }) => x.value)), liveThreads: (live ?? []).map((l: { to_address: string }) => ({ org: sup.name, address: l.to_address })), sentToday: 0, dailyLimit: 5, sentToRecipientRecently: 0, perRecipientLimit: 1, knownDomains: new Set([dom]), killSwitch: false, unsubscribeLine: OPT_OUT };
        const r = await submitDraft(db, { lane: "supplier", to: op.toEmail, subject: d.subject, body: d.body, recipientOrg: sup.name, orgDomain: dom, addressStatus: op.addressChecked ? "verified" : "risky", claims: d.claims }, ctx, { framework: op.framework, organisationId: null as unknown as string, evidence, supplierId: op.supplierId });
        if (aiCost > 0) await db.from("crm_drafts").update({ model_cost_pence: aiCost }).eq("id", r.draftId);
        await audit(db, userId, "crm.supplier_draft.create", r.draftId, { ok: r.ok, model: op.useModel, costPence: aiCost });
        return NextResponse.json(r.ok ? { ok: true, draftId: r.draftId, holds: r.holds, why: aiNote, costPence: aiCost } : { ok: false, draftId: r.draftId, blockers: r.blockers }); }
      case "lead_status": { const { error } = await db.from("crm_leads").update({ status: op.status }).eq("id", op.leadId); if (error) return dbErr(error.message); await audit(db, userId, "crm.lead.status", op.leadId, { status: op.status }); return NextResponse.json({ ok: true }); }
      case "revoke_link": { const { error } = await db.from("crm_landing_links").update({ status: "revoked" }).eq("id", op.linkId); if (error) return dbErr(error.message); await audit(db, userId, "crm.link.revoke", op.linkId); return NextResponse.json({ ok: true }); }
      case "suppress": { const { error } = await db.from("crm_suppressions").upsert({ value: op.value, reason: op.reason }); if (error) return dbErr(error.message); await db.from("crm_organisations").update({ status: "suppressed" }).eq("domain", op.value); await audit(db, userId, "crm.suppress", op.value, { reason: op.reason }); return NextResponse.json({ ok: true }); }
      case "decide": { const r = op.decision === "approve" ? await approve(db, op.approvalId, op.hash, userId) : await reject(db, op.approvalId, userId); if (!r.ok) return bad(r.message, 409);
        await db.from("crm_drafts").update({ status: op.decision === "approve" ? "approved" : "rejected" }).eq("approval_id", op.approvalId); await audit(db, userId, `crm.draft.${op.decision}`, op.approvalId, {}); return NextResponse.json({ ok: true, sent: false, note: "Decision recorded. Nothing was sent." }); }
      case "draft": {
        const [{ data: org }, { data: c }, { data: ev }, { data: sup }, { data: live }, { data: sentToday }, { data: known }] = await Promise.all([
          db.from("crm_organisations").select("id,name,domain,segment").eq("id", op.organisationId).maybeSingle(), db.from("crm_contacts").select("*").eq("id", op.contactId).maybeSingle(),
          db.from("crm_evidence").select("fact,source_url,inferred,signal").eq("organisation_id", op.organisationId), db.from("crm_suppressions").select("value"),
          db.from("crm_drafts").select("to_address,organisation_id,status").in("status", ["pending", "approved"]).eq("organisation_id", op.organisationId),
          db.from("crm_drafts").select("id").eq("status", "sent").gte("created_at", new Date(Date.now() - 86_400_000).toISOString()), db.from("crm_contacts").select("email").limit(2000)]);
        if (!org || !c || c.organisation_id !== org.id) return bad("Organisation and contact do not match.");
        if (!c.email) return bad("This contact has no email address.");
        const evidence: Evidence[] = (ev ?? []).map((e: Record<string, unknown>) => ({ fact: String(e.fact), sourceUrl: String(e.source_url), inferred: e.inferred === true, signal: (e.signal as Evidence["signal"]) ?? undefined }));
        const supplierLane0 = ["supplier_enquiry", "sample_request", "supplier_negotiation"].includes(op.framework);
        let aiCost = 0; let aiNote: string | null = null;
        let d = composeDraft({ framework: op.framework, contactName: c.name, orgName: org.name, senderName: SENDER, ownDomain: OWN[0], optOutLine: OPT_OUT, evidence, ask: op.ask, product: op.product ?? undefined });
        if (d.error) return bad(d.error);
        if (op.useModel) {
          const [{ data: prev }, cat] = await Promise.all([db.from("crm_communications").select("direction,subject").eq("organisation_id", org.id).order("occurred_at", { ascending: false }).limit(5), loadContentCatalogue(db).catch(() => [])]);
          const m = await runModelDraft(db, { organisation: { name: org.name, segment: org.segment, website: org.domain }, contact: { name: c.name, role: c.role ?? null },
            evidence: evidence.map((e, i) => ({ ...e, id: `e${i + 1}` })), products: cat.filter((p) => p.status === "purchasable").slice(0, 12).map((p) => ({ handle: p.handle, title: p.title, note: "" })),
            previous: (prev ?? []).map((x: { direction: string; subject: string | null }) => ({ direction: x.direction, summary: x.subject ?? "" })), upcoming: [], ask: op.ask, framework: op.framework }, supplierLane0 ? "supplier" : "sales");
          if (!m.ok) return bad(`The AI draft was not created (${m.reason}): ${m.message} You can create the template draft instead.`, 409);
          d = { subject: m.subject, body: [m.body, "", `Kind regards,\n${SENDER}`, ...(supplierLane0 ? [] : ["", OPT_OUT])].join("\n"), claims: m.claims }; aiCost = m.costPence; aiNote = m.why;
        }
        const supplierLane = ["supplier_enquiry", "sample_request", "supplier_negotiation"].includes(op.framework);
        const ctx: Ctx = { ownDomains: OWN, suppressed: new Set((sup ?? []).map((s: { value: string }) => s.value)), liveThreads: (live ?? []).map((l: { to_address: string }) => ({ org: org.name, address: l.to_address })), sentToday: (sentToday ?? []).length, dailyLimit: 5, sentToRecipientRecently: 0, perRecipientLimit: 1, knownDomains: new Set((known ?? []).map((k: { email: string | null }) => (k.email ?? "").split("@")[1]).filter(Boolean)), killSwitch: false, unsubscribeLine: OPT_OUT };
        const r = await submitDraft(db, { lane: supplierLane ? "supplier" : "sales", to: c.email, subject: d.subject, body: d.body, recipientOrg: org.name, orgDomain: org.domain ?? (c.email.split("@")[1] ?? ""), addressStatus: c.address_status, claims: d.claims, recipientIsIndividual: c.is_individual, hasConsentOrB2BBasis: Boolean(c.lawful_basis) }, ctx, { framework: op.framework, organisationId: org.id, evidence });
        if (aiCost > 0) await db.from("crm_drafts").update({ model_cost_pence: aiCost }).eq("id", r.draftId);
        await audit(db, userId, "crm.draft.create", r.draftId, { ok: r.ok, model: op.useModel, costPence: aiCost });
        return NextResponse.json(r.ok ? { ok: true, draftId: r.draftId, holds: r.holds, why: aiNote, costPence: aiCost } : { ok: false, draftId: r.draftId, blockers: r.blockers }, { status: 200 }); }
    }
  });
}
