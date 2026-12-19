import type { AdminDb } from "../admin-route";
import { dedupeKey, newAffiliateCode, type Prospect } from "./creators";

/** One place that writes a prospect into the CRM, used by the founder's "add" form and by the Creator Discovery Agent. Stage is always "discovered". */
export async function saveProspect(db: AdminDb, c: Prospect, note?: string): Promise<{ ok: true; id: string; key: string } | { ok: false; duplicate: boolean }> {
  const key = dedupeKey(c);
  const { data: taken } = await db.from("creators").select("code").limit(5000);
  const code = newAffiliateCode(new Set(((taken ?? []) as { code: string }[]).map((r) => r.code)));
  const { data, error } = await db.from("creators").insert({
    code, name: c.name, platform: c.platform, handle: c.handle, status: "prospect", stage: "discovered", kind: c.kind, profile_url: c.profile_url,
    business_contact: c.business_contact, contact_channel: c.contact_channel, relationship: c.relationship, proposed_collaboration: c.proposed_collaboration,
    suggested_product: c.suggested_product, opportunity: c.opportunity, evidence: c.evidence, unavailable: c.unavailable, researched_on: c.researched_on,
    dedupe_key: key, notes: (note ? `${note} ` : "") + c.reason,
  }).select("id").maybeSingle();
  if (error || !data) return { ok: false, duplicate: (error as { code?: string } | null)?.code === "23505" };
  return { ok: true, id: data.id as string, key };
}
