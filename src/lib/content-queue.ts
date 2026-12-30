import plan from "../../data/whatsapp-plan.json";
import winter from "../../data/content-winter.json";
import join from "../../data/content-join.json";
import jumuahMail from "../../data/jumuah-emails.json";
import daily from "../../data/daily-reminders.json";
import cadence from "../../data/cadence.json";
import carousels from "../../data/carousels.json";
import surahs from "../../data/surahs.json";
import tafsirCache from "../../data/tafsir-cache.json";
const cite = (ref: string) => ref.replace(/Qur'an (\d+):/, (_m, c: string) => `Surah ${(surahs as Record<string, { name: string; ar: string }>)[c]?.name ?? ""} (سورة ${(surahs as Record<string, { ar: string }>)[c]?.ar ?? ""}), Qur'an ${c}:`);

/**
 * The content delivery queue: every scheduled post with its finished asset(s), caption, hook, hashtags, call to action, UK time, sources, link and status.
 * Prepared content is NOT published content: `published` is only ever set by the founder in the dashboard (with the post's URL where there is one).
 */
export type Platform = "whatsapp" | "instagram" | "tiktok" | "youtube" | "email";
export type Status = "draft" | "ready" | "published" | "skipped";
export type Item = {
  id: string; platform: Platform; kind: string; date: string; time: string; title: string; hook: string | null; caption: string; hashtags: string[]; cta: string | null;
  assets: { src: string; label: string }[]; refs: { ref: string; arabic?: string; verified: boolean; grade?: string; urls: string[]; translator?: string; consulted?: string; note?: string; surahAr?: string; tafsir?: { work: string; scholar: string; url: string; excerpt: string }; claims?: string[]; checkStatus?: string }[]; link: string | null; objective: string | null;
  defaultStatus: Status; needsReligiousCheck: boolean;
};
const PLATFORM_LABEL: Record<Platform, string> = { whatsapp: "WhatsApp", instagram: "Instagram", tiktok: "TikTok", youtube: "YouTube Shorts", email: "Email" };
export const platformLabel = (p: Platform) => PLATFORM_LABEL[p];

/** One plain line that places a daily reminder in time. Ramadan 2027 is expected to begin about 8 February (moon sighting decides), so the wording always says expected. */
const RAMADAN_START = "2027-02-08";
export function timelyLead(date: string): string {
  const days = Math.round((Date.parse(`${RAMADAN_START}T12:00:00Z`) - Date.parse(`${date}T12:00:00Z`)) / 86400000);
  if (days > 45 || days < -29) return "";
  if (days > 14) return `Ramadan is expected in about ${Math.round(days / 7)} weeks, around 8 February, subject to the moon.`;
  if (days > 7) return `Ramadan is about two weeks away, expected around 8 February.`;
  if (days > 1) return `Ramadan is expected in ${days} days. A good week to prepare.`;
  if (days === 1) return "Ramadan is expected to begin tomorrow, subject to the moon.";
  if (days === 0) return "Ramadan is expected to begin around now, subject to the moon.";
  const day = 1 - days; // day of Ramadan
  if (day >= 21) return `Day ${day} of Ramadan, expected. The last ten nights are close.`;
  return `Day ${day} of Ramadan, expected, subject to the moon.`;
}
const WINTER_DIR = "/media/community/winter-ig";

type PlanPost = { date: string; time?: string; type: string; title: string; message: string; cta?: string; asset?: string; source?: { ref?: string; arabic?: string; grade?: string; urls?: string[]; translator?: string; consulted?: string; note?: string; tafsir?: { work: string; scholar: string; url: string; excerpt: string } } | null; sourceVerified?: boolean; status?: string };
export function buildManifest(): Item[] {
  const wa: Item[] = (plan.posts as PlanPost[]).map((p, i) => ({
    id: `wa-${p.date}-${i}`, platform: "whatsapp", kind: p.type, date: p.date, time: p.time ?? "08:00", title: p.title, hook: p.message.split("\n").find((l) => l.trim())?.slice(0, 120) ?? null,
    caption: p.message, hashtags: [], cta: p.cta || null, assets: p.asset ? [{ src: p.asset, label: "Card" }] : [], link: null, objective: p.type,
    refs: p.source?.ref ? [{ ref: p.source.ref, arabic: p.source.arabic, verified: p.sourceVerified === true, grade: p.source.grade, urls: p.source.urls ?? [], translator: p.source.translator, consulted: p.source.consulted, note: p.source.note, tafsir: p.source.tafsir }] : [],
    defaultStatus: "draft", needsReligiousCheck: Boolean(p.source?.ref),
  }));
  const ig: Item[] = (winter.items as { id: string; date: string; time: string; platform: Platform; kind: string; title: string; hook: string; objective: string; caption: string; cta: string; assets: string[] }[]).map((w) => ({
    id: w.id, platform: w.platform, kind: w.kind, date: w.date, time: w.time, title: w.title, hook: w.hook, caption: /^Add a Link sticker/.test(w.caption) ? w.caption : `${w.caption}\n\n${winter.disclosure}`,
    hashtags: /^Add a Link sticker/.test(w.caption) ? [] : winter.tags, cta: w.cta, assets: w.assets.map((a) => ({ src: `${WINTER_DIR}/${a}.png`, label: a.replace(/^(feed|story)-\d-?/, "$1 ").replace(/-/g, " ") })),
    refs: [], link: winter.link, objective: w.objective, defaultStatus: "ready", needsReligiousCheck: false,
  }));
  const jn: Item[] = (join.items as unknown as (Omit<(typeof join.items)[number], "assets"> & { assets: string[]; ref?: Item["refs"][number] | Item["refs"] })[]).map((w) => ({
    id: w.id, platform: w.platform as Platform, kind: w.kind, date: w.date, time: w.time, title: w.title, hook: w.hook, caption: w.caption, hashtags: w.tags ? join.tags : [], cta: w.cta,
    assets: w.assets.map((a) => ({ src: a.startsWith("/") ? a : `${join.dir}/${a}.png`, label: a.replace(/^.*\//, "").replace(/\.png$/, "").replace(/-/g, " ") })), refs: Array.isArray(w.ref) ? w.ref : w.ref ? [w.ref] : [], link: w.link ? (join.links as Record<string, string>)[w.link] ?? null : null,
    objective: w.objective, defaultStatus: "draft", needsReligiousCheck: Boolean(w.ref),
  }));
  const em: Item[] = jumuahMail.items.map((e) => ({
    id: `jumuah-email-${e.date}`, platform: "email", kind: "Email to the community (send is approved in Approvals)", date: e.date, time: "07:30", title: e.subject, hook: e.headline,
    caption: `${e.paragraphs.join("\n\n")}\n\n${e.quote.ref}:\n"${e.quote.text}"`, hashtags: [], cta: "Get Friday reminders on WhatsApp", assets: [], link: null,
    objective: "Weekly Jumu'ah email to the email community. Proposed automatically from Wednesday; sent only after you approve it. Use Send me a test to preview it.",
    refs: [], defaultStatus: "draft", needsReligiousCheck: true,
  }));
  const dl: Item[] = daily.items.map((d) => ({
    id: d.id, platform: "whatsapp", kind: "Daily reminder", date: d.date, time: d.time, title: d.title, hook: d.quote,
    caption: `Daily reminder.\n\n${timelyLead(d.date) ? `${timelyLead(d.date)}\n\n` : ""}"${d.quote.replace(/\.$/, "")}${/[?!]$/.test(d.quote) ? "" : "."}"\n\n${d.arabic}\n\n${d.note ? `${d.note}\n\n` : ""}React with a 🤍 if this reached you today.\n\nSource\n${cite(d.ref)} · ${d.kind === "hadith" ? "Muhsin Khan" : "Sahih International"}\n${d.url.replace(/^https?:\/\//, "")}${(d as { tafsir?: { work: string; url: string } }).tafsir ? `\nTafsir: ${(d as { tafsir: { work: string } }).tafsir.work.replace(/, English, via quran.com.*$/, "")}\n${(d as { tafsir: { url: string } }).tafsir.url.replace(/^https?:\/\//, "")}` : ""}`,
    hashtags: [], cta: null, assets: [{ src: d.asset, label: d.title }], link: null, objective: "Daily Deen reminder",
    refs: [{ ref: d.ref, arabic: d.arabic ?? undefined, verified: true, grade: d.grade, urls: [d.url, ...(d.tafsir ? [d.tafsir.url] : [])], translator: d.translator, consulted: d.consulted, note: d.note || undefined, surahAr: (d as { surahAr?: string }).surahAr, tafsir: (d as { tafsir?: { work: string; scholar: string; url: string; excerpt: string } }).tafsir, claims: (d as { claims?: string[] }).claims, checkStatus: (d as { status?: string }).status }], defaultStatus: "draft", needsReligiousCheck: true,
  }));
  const cr: Item[] = carousels.carousels.map((c) => ({
    id: c.id, platform: "instagram", kind: `Carousel (${c.slides.length} slides), format ${c.format}`, date: c.date, time: c.time, title: c.title, hook: c.slides[0].head.replace(/<br>/g, " "), caption: c.caption, hashtags: [], cta: "Link in bio",
    assets: c.slides.map((_, i) => ({ src: `/media/community/carousels/${c.id}-${i + 1}.png`, label: `Slide ${i + 1}` })), refs: [], link: null, objective: "Educational carousel: Qur'an, tafsir and Sunnah", defaultStatus: "draft", needsReligiousCheck: true,
  }));
  const moves = cadence.moves as Record<string, { date: string; time?: string }>, parked = cadence.parked as Record<string, string>;
  const paced = [...wa, ...ig, ...jn, ...em, ...dl, ...cr].map((i) => {
    const m = moves[i.id]; const moved = m ? { ...i, date: m.date, time: m.time ?? i.time } : i;
    return parked[i.id] ? { ...moved, defaultStatus: "skipped" as Status, objective: `${parked[i.id]} ${moved.objective}` } : moved;
  });
  return attachEvidence(paced).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
}

/**
 * Evidence rule (founder, permanent): nothing that quotes or cites the Qur'an or a hadith is shown without its verified reference. Every citation in a post's text
 * ("Sahih al-Bukhari 3211", "Qur'an 62:9") is matched to the source record kept for it (translation, grade, where it was consulted, link) and attached, so the dashboard
 * always shows the evidence beside the post. A citation with no source record leaves the item without evidence, and the test suite fails.
 */
const CITE = /(Sahih al-Bukhari (\d+))|(Qur'an (\d+:\d+)(?:-\d+)?)|(Surah [A-Za-z' -]+ (\d+:\d+))/g;
function attachEvidence(items: Item[]): Item[] {
  const registry = new Map<string, Item["refs"][number]>();
  for (const e of (plan as { evidence?: { ref: string; arabic?: string; grade?: string; urls: string[]; translator?: string; consulted?: string; note?: string }[] }).evidence ?? []) { const m = /Sahih al-Bukhari (\d+)|Qur'an (\d+:\d+)/.exec(e.ref); if (m) registry.set(m[1] ?? m[2], { ref: e.ref, arabic: e.arabic, verified: true, grade: e.grade, urls: e.urls, translator: e.translator, consulted: e.consulted, note: e.note }); }
  for (const i of items) for (const r of i.refs) { const m = /Sahih al-Bukhari (\d+)/.exec(r.ref) ?? /Qur'an (\d+:\d+)/.exec(r.ref); if (m && r.verified && r.urls.length && !registry.has(m[1])) registry.set(m[1], r); }
  const tf = (r: Item["refs"][number]) => { const k = /Qur'an (\d+:\d+)/.exec(r.ref)?.[1]; const c = k ? (tafsirCache as Record<string, { work: string; scholar: string; url: string; excerpt: string }>)[k] : undefined; return k && !r.tafsir && c ? { ...r, tafsir: c, urls: r.urls.includes(c.url) ? r.urls : [...r.urls, c.url] } : r; };
  return items.map((i0) => {
    const i = { ...i0, refs: i0.refs.map(tf) };
    const text = `${i.caption} ${i.hook ?? ""}`; const keys = new Set<string>(); let m: RegExpExecArray | null; CITE.lastIndex = 0;
    while ((m = CITE.exec(text))) keys.add(m[2] ?? m[4] ?? m[6]);
    if (!keys.size) return i;
    const have = new Set(i.refs.map((r) => { const x = /Sahih al-Bukhari (\d+)|Qur'an (\d+:\d+)/.exec(r.ref); return x ? (x[1] ?? x[2]) : r.ref; }));
    const extra = [...keys].filter((k) => !have.has(k)).map((k) => registry.get(k)).filter((r): r is Item["refs"][number] => Boolean(r));
    const refs = [...i.refs, ...extra].map((r) => { const k = /Qur'an (\d+:\d+)/.exec(r.ref)?.[1]; const tf = k ? (tafsirCache as Record<string, { work: string; scholar: string; url: string; excerpt: string }>)[k] : undefined; return k && !r.tafsir && tf ? { ...r, tafsir: tf, urls: [...r.urls, ...(r.urls.includes(tf.url) ? [] : [tf.url])] } : r; });
    return { ...i, refs, needsReligiousCheck: true };
  });
}

export type StatusRow = { item_id: string; status: Status; published_url: string | null };
export type Workflow = { verification: string; creative: string; approval: string; publishing: string; revision: number; note: string | null; religious: boolean; verificationLabel: string; brief: { visualDirection: string; productionInstructions: string; productPlacement: string; graphicText: string; permissions: string; dependencies: string; relevance: string } };
export type View = Item & { workflow?: Workflow; status: Status; publishedUrl: string | null; overdue: boolean; today: boolean; blocked: string | null };
export const ukDate = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London" }).format(d);
export const ukHour = (d: Date) => Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", hour: "2-digit", hour12: false }).format(d));

export function withStatus(items: Item[], rows: StatusRow[], now: Date): View[] {
  const by = new Map(rows.map((r) => [r.item_id, r])); const today = ukDate(now);
  return items.map((i) => {
    const s = by.get(i.id); const status = s?.status ?? i.defaultStatus;
    // The religious gate: an item with a religious reference cannot be "ready" unless its source is recorded as verified.
    const gate = i.needsReligiousCheck && i.refs.some((r) => !r.verified) ? "Source not verified" : null;
    return { ...i, status, publishedUrl: s?.published_url ?? null, today: i.date === today, overdue: i.date < today && (status === "draft" || status === "ready"), blocked: status === "ready" && gate ? gate : gate };
  });
}

/** What to tell the founder this morning. Null when there is nothing to post or approve (no email is sent). */
/** Where an item really is, in plain words: imported research, artwork, approval, or ready. Never says "ready" before it is approved with artwork done. */
export function stageOf(v: View): string {
  const w = v.workflow;
  if (w) {
    if (v.status === "published") return "Published"; if (v.status === "skipped") return "Skipped";
    if (w.religious && w.verification !== "verified") return `Imported research: ${w.verificationLabel.toLowerCase()}`;
    if (w.creative === "not_started") return "Imported: artwork not started"; if (w.creative === "in_production") return "Artwork in production, not yet checked";
    if (w.approval === "revision_requested") return "Changes requested by you"; if (w.approval === "rejected") return "Rejected";
    if (w.approval !== "approved") return "Artwork finished: awaiting your approval"; return "Approved: ready to publish";
  }
  return v.status === "ready" ? "Ready to publish" : v.status === "published" ? "Published" : v.status === "skipped" ? "Skipped" : "Draft: awaiting your approval";
}
const GROUP = (p: Platform) => (p === "whatsapp" ? "WhatsApp" : p === "email" ? "Email" : "Instagram & TikTok");
export function dailyBriefing(views: View[], pendingApprovals: number) {
  const post = views.filter((v) => v.today && v.status === "ready" && !v.blocked);
  const toApprove = views.filter((v) => (v.today || v.overdue) && v.status === "draft");
  if (!post.length && !toApprove.length && !pendingApprovals) return null;
  const platforms = [...new Set(post.map((p) => p.platform))];
  const groups = [...new Set(platforms.map(GROUP))];
  const subject = post.length ? `Post these today — ${groups.join(", ")}` : "Yaqeen — Content awaiting approval";
  return { subject, post, toApprove, pendingApprovals, platforms };
}
