/**
 * The Winter Collection size guide (pure). Founder-editable in Admin > Winter Drop (site_content key `config.size_guide`), no deployment needed.
 * Every row has a confirmation flag: customers see a garment length ONLY for a confirmed row, and a paid order is only ever accepted for a confirmed,
 * available size. Fit is never guaranteed from height alone: lengths are the finished garment, shoulders and chest are shown once supplied.
 */
export type SizeRow = {
  size: string;
  refHeightCm: number | null; minHeightCm: number | null; maxHeightCm: number | null;
  lengthCm: number | null; chestCm: number | null; shoulderCm: number | null; sleeveCm: number | null;
  fit: string; available: boolean; confirmed: boolean;
};
export type SizeGuide = { rows: SizeRow[]; fitNote: string; ankleGapCm: [number, number] };

/** DRAFT starting values (founder, 28 Dec: supplier is 166 cm tall; 29 Dec 2026: lengthened by 2 cm so the hem sits 6 cm above the ankle (was 8 cm), giving 134 cm for the reference height; the other sizes add 6 cm of length per 6 cm of height). Nothing is confirmed until the supplier confirms it. Nothing is confirmed until the supplier confirms it. */
export const DEFAULT_GUIDE: SizeGuide = {
  fitNote: "A relaxed Moroccan cut, made to be worn over other clothing and to finish about 6 cm above the ankle at the reference height.",
  ankleGapCm: [5, 7],
  rows: [
    { size: "S", refHeightCm: 166, minHeightCm: 160, maxHeightCm: 169, lengthCm: 134, chestCm: null, shoulderCm: null, sleeveCm: null, fit: "", available: true, confirmed: false },
    { size: "M", refHeightCm: 172, minHeightCm: 170, maxHeightCm: 175, lengthCm: 140, chestCm: null, shoulderCm: null, sleeveCm: null, fit: "", available: true, confirmed: false },
    { size: "L", refHeightCm: 178, minHeightCm: 176, maxHeightCm: 181, lengthCm: 146, chestCm: null, shoulderCm: null, sleeveCm: null, fit: "", available: true, confirmed: false },
    { size: "XL", refHeightCm: 184, minHeightCm: 182, maxHeightCm: 187, lengthCm: 152, chestCm: null, shoulderCm: null, sleeveCm: null, fit: "", available: true, confirmed: false },
    { size: "XXL", refHeightCm: 190, minHeightCm: 188, maxHeightCm: 200, lengthCm: 158, chestCm: null, shoulderCm: null, sleeveCm: null, fit: "", available: true, confirmed: false },
  ],
};

export const cmToFtIn = (cm: number): { ft: number; inch: number } => { const total = Math.round(cm / 2.54); return { ft: Math.floor(total / 12), inch: total % 12 }; };
export const formatFtIn = (cm: number | null): string => { if (cm === null) return ""; const { ft, inch } = cmToFtIn(cm); return `${ft}'${inch}"`; };
export const ftInToCm = (ft: number, inch: number): number => Math.round((ft * 12 + inch) * 2.54);
export const cmToIn = (cm: number): number => Math.round(cm / 2.54);

const num = (v: unknown, lo: number, hi: number): number | null | typeof NaN => { if (v === null || v === undefined || v === "") return null; const n = Number(v); return Number.isFinite(n) && n >= lo && n <= hi ? Math.round(n * 10) / 10 : NaN; };
export function parseSizeGuide(raw: unknown): { ok: true; value: SizeGuide } | { ok: false; error: string } {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  if (!Array.isArray(o.rows) || o.rows.length < 1 || o.rows.length > 10) return { ok: false, error: "Add between 1 and 10 sizes." };
  const rows: SizeRow[] = []; const seen = new Set<string>();
  for (const r0 of o.rows) {
    const r = (r0 ?? {}) as Record<string, unknown>; const size = String(r.size ?? "").trim().toUpperCase();
    if (!/^[A-Z0-9]{1,4}$/.test(size) || seen.has(size)) return { ok: false, error: `Size name "${size}" is missing or repeated.` }; seen.add(size);
    const f = { refHeightCm: num(r.refHeightCm, 120, 230), minHeightCm: num(r.minHeightCm, 120, 230), maxHeightCm: num(r.maxHeightCm, 120, 230), lengthCm: num(r.lengthCm, 60, 220), chestCm: num(r.chestCm, 40, 200), shoulderCm: num(r.shoulderCm, 30, 100), sleeveCm: num(r.sleeveCm, 30, 120) };
    for (const [k, v] of Object.entries(f)) if (Number.isNaN(v)) return { ok: false, error: `${size}: ${k} is outside a sensible range (centimetres).` };
    if (f.minHeightCm !== null && f.maxHeightCm !== null && f.minHeightCm > f.maxHeightCm) return { ok: false, error: `${size}: the minimum height is above the maximum.` };
    const confirmed = r.confirmed === true;
    if (confirmed && (f.lengthCm === null || f.refHeightCm === null)) return { ok: false, error: `${size}: a confirmed size needs a garment length and a reference height.` };
    rows.push({ size, ...(f as Omit<SizeRow, "size" | "fit" | "available" | "confirmed">), fit: String(r.fit ?? "").slice(0, 200), available: r.available !== false, confirmed });
  }
  const gap = Array.isArray(o.ankleGapCm) ? [Number(o.ankleGapCm[0]), Number(o.ankleGapCm[1])] : DEFAULT_GUIDE.ankleGapCm;
  if (!(gap[0] >= 0 && gap[1] >= gap[0] && gap[1] <= 20)) return { ok: false, error: "The ankle gap range is not sensible." };
  return { ok: true, value: { rows, fitNote: String(o.fitNote ?? DEFAULT_GUIDE.fitNote).slice(0, 300), ankleGapCm: [gap[0], gap[1]] } };
}

/** What the public may see: lengths and reference heights only for confirmed rows. Draft numbers never leave the dashboard. */
export function publicGuide(g: SizeGuide): SizeGuide {
  // Provisional rows stay visible (founder decision, 28 Dec 2026) but keep confirmed:false so the page labels them provisional. Chest/shoulder/sleeve stay hidden until confirmed.
  return { ...g, rows: g.rows.map((r) => r.confirmed ? r : { ...r, chestCm: null, shoulderCm: null, sleeveCm: null }) };
}

/** Closest confirmed size for a height, as a SUGGESTION. Returns null when nothing is confirmed. Never a guarantee of fit. */
export function suggestSize(heightCm: number, g: SizeGuide, includeProvisional = false): { size: string; note: string; provisional: boolean } | null {
  const rows = g.rows.filter((r) => (includeProvisional || r.confirmed) && r.refHeightCm !== null);
  if (!rows.length || !Number.isFinite(heightCm)) return null;
  const inRange = rows.find((r) => r.minHeightCm !== null && r.maxHeightCm !== null && heightCm >= r.minHeightCm && heightCm <= r.maxHeightCm);
  const best = inRange ?? [...rows].sort((a, b) => Math.abs((a.refHeightCm as number) - heightCm) - Math.abs((b.refHeightCm as number) - heightCm))[0];
  const off = heightCm - (best.refHeightCm as number);
  const note = Math.abs(off) <= 3 ? "Close to this size's reference height." : off > 0 ? "Taller than the reference height: the hem will sit higher above the ankle." : "Shorter than the reference height: the hem will sit lower.";
  return { size: best.size, note, provisional: !best.confirmed };
}
/** Where the hem would fall for a wearer: roughly how many cm above the floor, from height and garment length, as an illustration only. */
export const lengthComparison = (garmentCm: number, existingCm: number) => { const d = Math.round(garmentCm - existingCm); return d === 0 ? "the same length as your garment" : d > 0 ? `${d} cm longer than your garment` : `${-d} cm shorter than your garment`; };
