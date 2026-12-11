/** Carousel specification and validation (pure, no imports, so a script can load it directly). A deck is data: the founder edits it, the renderer draws it. */
export const SIZES = {
  instagram_portrait: { width: 1080, height: 1350, label: "Instagram portrait 4:5 (1080 x 1350)" },
  instagram_square: { width: 1080, height: 1080, label: "Instagram square 1:1 (1080 x 1080)" },
  tiktok_photo: { width: 1080, height: 1920, label: "TikTok photo mode 9:16 (1080 x 1920)" },
} as const;
export type SizeKey = keyof typeof SIZES;
export const TEMPLATES = ["cover", "statement", "steps", "compare", "reminder", "photo", "cta"] as const;
export type Template = (typeof TEMPLATES)[number];
export const TEMPLATE_LABEL: Record<Template, string> = { cover: "Cover (opening hook)", statement: "Statement", steps: "Numbered guide", compare: "Comparison", reminder: "Reminder with source", photo: "Photograph", cta: "Call to action" };

export type Slide = {
  template: Template;
  theme?: "dark" | "light";
  kicker?: string;
  headline: string;
  body?: string;
  items?: string[];
  columns?: { title: string; points: string[] }[];
  /** A catalogue photograph (`photo:<handle>:<n>`) or a file under /media/. Never a remote URL. */
  image?: string;
  source?: string;          // reminders: the named reference, shown on the slide
  cta?: string;
};
export type Deck = { size: SizeKey; slides: Slide[]; showBrand?: boolean; showCounter?: boolean; footer?: string };

const MEDIA = /^\/media\/[A-Za-z0-9_\-./ ]+\.(jpe?g|png|webp)$/;
export const isSafeImage = (p: string) => MEDIA.test(p) && !p.includes("..");
const STYLE = /!|[—–]|\p{Extended_Pictographic}/u;

/** Limits that keep text inside the layout at the sizes the templates use. Returns every problem, so the editor can show them together. */
export function validateDeck(raw: unknown): { ok: true; deck: Deck } | { ok: false; errors: string[] } {
  const errors: string[] = [];
  const d = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  if (typeof d.size !== "string" || !(d.size in SIZES)) errors.push("Choose an image size.");
  const slides = Array.isArray(d.slides) ? d.slides : [];
  if (slides.length < 1 || slides.length > 10) errors.push("A carousel has 1 to 10 slides.");
  const out: Slide[] = [];
  slides.slice(0, 10).forEach((s: Record<string, unknown>, i: number) => {
    const at = `Slide ${i + 1}`;
    const str = (k: string, max: number, req = false) => { const v = s[k]; if (v === undefined || v === null || v === "") { if (req) errors.push(`${at}: ${k} is required.`); return undefined; } if (typeof v !== "string" || v.length > max) { errors.push(`${at}: ${k} is too long (max ${max}).`); return undefined; } return v.trim(); };
    const template = TEMPLATES.includes(s.template as Template) ? (s.template as Template) : (errors.push(`${at}: choose a layout.`), "statement" as Template);
    const slide: Slide = { template, headline: str("headline", template === "cover" ? 90 : 110, true) ?? "" };
    const kicker = str("kicker", 40); if (kicker) slide.kicker = kicker;
    const body = str("body", 260); if (body) slide.body = body;
    const source = str("source", 120); if (source) slide.source = source;
    const cta = str("cta", 40); if (cta) slide.cta = cta;
    if (s.theme === "dark" || s.theme === "light") slide.theme = s.theme;
    if (s.image !== undefined && s.image !== "") { if (typeof s.image === "string" && (isSafeImage(s.image) || /^photo:[a-z0-9-]+:\d{1,2}$/.test(s.image))) slide.image = s.image; else errors.push(`${at}: the image must be one of your own product photographs.`); }
    if (s.items !== undefined) { if (Array.isArray(s.items) && s.items.length <= 5 && s.items.every((x) => typeof x === "string" && x.length <= 90 && x.trim())) slide.items = (s.items as string[]).map((x) => x.trim()); else errors.push(`${at}: up to 5 short list lines.`); }
    if (s.columns !== undefined) { const c = s.columns as { title?: unknown; points?: unknown }[]; if (Array.isArray(c) && c.length === 2 && c.every((x) => typeof x?.title === "string" && x.title.length <= 30 && Array.isArray(x.points) && x.points.length <= 4 && x.points.every((p) => typeof p === "string" && p.length <= 60))) slide.columns = c as Slide["columns"]; else errors.push(`${at}: a comparison needs two columns with up to 4 short points each.`); }
    if (template === "steps" && !(slide.items && slide.items.length >= 2)) errors.push(`${at}: a numbered guide needs at least 2 lines.`);
    if (template === "compare" && !slide.columns) errors.push(`${at}: a comparison needs two columns.`);
    if (template === "reminder" && !slide.source) errors.push(`${at}: a reminder must name its source (reference and translation).`);
    if (template === "photo" && !slide.image) errors.push(`${at}: choose a photograph.`);
    if (template === "cta" && !slide.cta) errors.push(`${at}: add the call to action.`);
    const all = [slide.headline, slide.body, slide.kicker, slide.cta, ...(slide.items ?? []), ...(slide.columns?.flatMap((c) => [c.title, ...c.points]) ?? [])].join(" ");
    if (STYLE.test(all)) errors.push(`${at}: no exclamation marks, emoji or dashes (house style).`);
    out.push(slide);
  });
  if (errors.length) return { ok: false, errors };
  return { ok: true, deck: { size: d.size as SizeKey, slides: out, showBrand: d.showBrand !== false, showCounter: d.showCounter !== false, footer: typeof d.footer === "string" ? d.footer.slice(0, 60) : undefined } };
}
