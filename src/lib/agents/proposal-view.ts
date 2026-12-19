// Turns an agent proposal (stored as JSON) into plain sections a non-technical founder can read, and into a downloadable text pack.
// Pure. Nothing here changes a proposal: the approved action and its hash stay exactly as they were.
export type View = { kind: string; headline: string; fields: { label: string; value: string }[]; lists: { label: string; items: string[] }[]; cta: string | null; assets: string[]; productHandle: string | null; production: { cost: string; time: string } };
const s = (v: unknown) => (typeof v === "string" ? v : v == null ? "" : String(v));
const arr = (v: unknown): string[] => (Array.isArray(v) ? v.map((x) => s(x)).filter(Boolean) : []);
const KIND: Record<string, string> = { social_post: "Daily post", social_video_concept: "Short video", social_carousel_concept: "Carousel", b2b_campaign_concept: "B2B idea", creative_brief: "Production pack" };
export const CONCEPT_TYPES = ["social_post", "social_video_concept", "social_carousel_concept", "b2b_campaign_concept"] as const;

/** Estimated money cost to produce it: only what is knowable. Own photographs and own editing cost nothing in cash; generated media is £0 until a spend is approved. */
export function productionEstimate(type: string, a: Record<string, unknown>): { cost: string; time: string } {
  const noFootage = /^none$/i.test(s(a.footage_needed).trim()) || !a.footage_needed;
  switch (type) {
    case "social_video_concept": return { cost: noFootage ? "£0 in cash (uses your existing assets)" : "£0 in cash if you film it yourself. Generated footage is disabled until you approve a spend.", time: noFootage ? "About 1 hour to edit" : "About 2 to 3 hours: filming, then editing" };
    case "social_carousel_concept": return { cost: "£0 (built from our templates and your product photographs)", time: "About 30 minutes" };
    case "social_post": return { cost: "£0 (a photograph and a caption)", time: "About 15 minutes" };
    case "b2b_campaign_concept": return { cost: "£0 until a real organisation is chosen. Outreach is drafted separately and needs your approval.", time: "About 20 minutes to turn into a draft" };
    default: return { cost: "Not estimated", time: "Not estimated" };
  }
}

export function describeProposal(type: string | null | undefined, action: Record<string, unknown>): View {
  const t = type ?? "other"; const cta = action.cta as { text?: string; type?: string } | undefined;
  const fields: View["fields"] = []; const lists: View["lists"] = [];
  const add = (label: string, v: unknown) => { const x = s(v).trim(); if (x) fields.push({ label, value: x }); };
  add("Hook", action.hook); add("Audience", action.audience); add("Goal", s(action.objective).replace(/_/g, " "));
  if (t === "social_post") { add("Day and channel", `${s(action.day).toUpperCase()} on ${s(action.channel)} (${s(action.format)})`); add("Caption", action.caption); }
  if (t === "social_video_concept") { lists.push({ label: "Beats", items: arr(action.beats) }); lists.push({ label: "On-screen text", items: arr(action.on_screen_text) }); add("Footage still needed", action.footage_needed); }
  if (t === "social_carousel_concept") lists.push({ label: "Slides", items: (Array.isArray(action.slides) ? action.slides : []).map((x, i) => `${i + 1}. ${s((x as { headline?: unknown }).headline)}: ${s((x as { body?: unknown }).body)}`) });
  if (t === "b2b_campaign_concept") { add("Who it is for", s(action.segment).replace(/_/g, " ")); add("The idea", action.concept); add("Why it could work", action.angle); add("The ask", action.ask); }
  // Proposals of a type with no special layout (an email draft, a report) still show their readable text fields, never raw JSON.
  if (!fields.some((f) => f.label === "Caption")) add("Caption", action.caption);
  if (!fields.length && !lists.length) for (const [k, v] of Object.entries(action)) if (typeof v === "string" && v.trim()) add(k.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase()), v);
  const headline = s(action.title) || s(action.hook) || s(action.concept).slice(0, 80);
  return { kind: KIND[t] ?? "Proposal", headline, fields, lists: lists.filter((l) => l.items.length), cta: cta?.text ? `${cta.text}${cta.type ? ` (${cta.type})` : ""}` : null, assets: arr(action.assets), productHandle: s(action.product_handle) || null, production: productionEstimate(t, action) };
}

export function packText(title: string, type: string | null | undefined, action: Record<string, unknown>, brief?: Record<string, unknown> | null): string {
  const v = describeProposal(type, action);
  const out = [`${title}`, `${v.kind}${v.productHandle ? ` | product: ${v.productHandle}` : ""}`, ""];
  for (const f of v.fields) out.push(`${f.label}: ${f.value}`);
  for (const l of v.lists) { out.push("", `${l.label}:`); l.items.forEach((i) => out.push(`  - ${i}`)); }
  if (v.cta) out.push("", `Call to action: ${v.cta}`);
  if (v.assets.length) out.push(`Assets: ${v.assets.join(", ")}`);
  out.push("", `Estimated cost: ${v.production.cost}`, `Estimated time: ${v.production.time}`);
  if (brief) out.push("", "PRODUCTION PACK", "===============", briefText(brief));
  return out.join("\n");
}

export function briefText(b: Record<string, unknown>): string {
  const lines: string[] = [];
  const sec = (name: string, items: unknown[]) => { if (items.length) { lines.push("", `${name}`); items.forEach((i, n) => lines.push(`  ${n + 1}. ${typeof i === "string" ? i : Object.entries(i as Record<string, unknown>).map(([k, v]) => `${k.replace(/_/g, " ")}: ${s(v)}`).join(" | ")}`)); } };
  if (b.voiceover) lines.push(`Voiceover: ${s(b.voiceover)}`);
  sec("Script, beat by beat", (b.script as unknown[]) ?? []); sec("Storyboard", (b.storyboard as unknown[]) ?? []); sec("Shot list", (b.shot_list as unknown[]) ?? []);
  sec("On-screen typography", (b.typography as unknown[]) ?? []); sec("Camera movement", (b.camera as unknown[]) ?? []); sec("Image-generation prompts (not run; spend disabled)", (b.image_prompts as unknown[]) ?? []);
  sec("Animation prompts (not run; spend disabled)", (b.animation_prompts as unknown[]) ?? []); sec("Editing instructions", (b.editing as unknown[]) ?? []);
  const cap = b.captions as { instagram?: string; tiktok?: string } | undefined; if (cap) { lines.push("", `Instagram caption: ${s(cap.instagram)}`, `TikTok caption: ${s(cap.tiktok)}`); }
  if (b.cta) lines.push("", `Call to action: ${s(b.cta)}`); sec("Assets needed", (b.assets_needed as unknown[]) ?? []);
  return lines.join("\n");
}
