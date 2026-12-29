import { cleanInterests, cleanName, cleanText } from "./community";
/** Optional community details on top of the validated email + consent. All free text is reduced to a safe, short form. */
export const parseCommunityExtras = (b: Record<string, unknown>) => ({
  firstName: cleanName(b.firstName), interests: cleanInterests(b.interests), refCode: cleanText(b.ref), campaign: cleanText(b.campaign, 60),
  utm: Object.fromEntries(["utm_source", "utm_medium", "utm_campaign", "utm_content"].flatMap((k) => { const v = cleanText((b.utm as Record<string, unknown> | undefined)?.[k], 60); return v ? [[k, v]] : []; })) as Record<string, string>,
});
