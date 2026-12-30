import data from "../../data/jumuah-emails.json";
import { renderDesign } from "./email-design";

/**
 * The Friday Jumu'ah email (pure and tested). One entry per Friday, personalised with the first name when known. It is only ever PROPOSED
 * (from Wednesday noon UK) and sent after the founder approves it; nobody who is unsubscribed or has not consented is emailed.
 */
export type JumuahEmail = { date: string; subject: string; preheader: string; headline: string; paragraphs: string[]; quote: { ref: string; text: string } };
export const JUMUAH_EMAILS = data.items as JumuahEmail[];
const SITE = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://yaqeencollective.com").replace(/\/$/, "");

const ukParts = (d: Date) => { const p = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hour12: false, weekday: "short" }).formatToParts(d); const g = (t: string) => p.find((x) => x.type === t)?.value ?? ""; return { date: `${g("year")}-${g("month")}-${g("day")}`, hour: Number(g("hour")) % 24, weekday: g("weekday") }; };
const addDays = (date: string, n: number) => new Date(new Date(date + "T12:00:00Z").getTime() + n * 86_400_000).toISOString().slice(0, 10);

/** The Friday email to prepare right now: from Wednesday 12:00 UK until the end of Friday. Null on other days or when no email is written for that Friday. */
export function dueJumuah(now: Date): JumuahEmail | null {
  const u = ukParts(now); const dow = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(u.weekday);
  if (dow === 2 && u.hour < 12) return null; if (dow < 2 || dow > 4) return null;
  const friday = addDays(u.date, 4 - dow);
  return JUMUAH_EMAILS.find((e) => e.date === friday) ?? null;
}

export function renderJumuahEmail(e: JumuahEmail, o: { firstName?: string | null; unsubscribeUrl: string | null }) {
  const first = (o.firstName ?? "").trim().split(/\s+/)[0] ?? "";
  const d = renderDesign({
    kind: "marketing", theme: "dark", title: e.subject, preheader: e.preheader, label: "Jumu'ah", headline: e.headline,
    greeting: first ? `Assalamu alaykum ${first},` : "Assalamu alaykum,", paragraphs: e.paragraphs,
    details: { rows: [{ label: e.quote.ref, value: e.quote.text }] },
    cta: { label: "Get Friday reminders on WhatsApp", href: `${SITE}${data.channelLink}` },
    signoff: ["Jumu'ah mubarak,", "Yaqeen Collective"],
    note: "You are receiving this because you joined the Yaqeen community. Free, and you can leave at any time.",
    unsubscribe: o.unsubscribeUrl ? { href: o.unsubscribeUrl, label: "Unsubscribe or change what you hear" } : null,
  });
  return { subject: e.subject, ...d };
}
