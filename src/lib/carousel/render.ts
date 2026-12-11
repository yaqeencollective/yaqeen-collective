/**
 * Draws a carousel slide to a PNG with satori (via next/og). Black and white, Inter only. No Cormorant here: the serif is reserved for hadith on the site.
 * Pure of the framework: the caller passes next/og's ImageResponse in, so a script and a route use the same code. Only node built-ins are imported.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Deck, Slide } from "./spec.ts";
import { SIZES } from "./spec.ts";

type Node = { type: string; props: { style?: Record<string, unknown>; children?: unknown; [k: string]: unknown } };
const h = (type: string, style: Record<string, unknown>, children?: unknown, extra: Record<string, unknown> = {}): Node => ({ type, props: { style: type === "div" || type === "span" ? { display: "flex", ...style } : style, children, ...extra } });

const FONT_DIR = join(process.cwd(), "src/lib/carousel/fonts");
let fontCache: { name: string; data: Buffer; weight: 400 | 600 | 700; style: "normal" }[] | null = null;
function fonts() {
  fontCache ??= ([["Inter-Regular.otf", 400], ["Inter-SemiBold.otf", 600], ["Inter-Bold.otf", 700]] as const).map(([f, weight]) => ({ name: "Inter", data: readFileSync(join(FONT_DIR, f)), weight, style: "normal" as const }));
  return fontCache;
}

export type ImageResolver = (ref: string) => string | null;
/** Resolves a `photo:<handle>:<n>` or /media path to a data URI read from public/. The catalogue lookup is injected so this file stays dependency-free. */
export function fileImage(publicPath: string): string | null {
  try {
    if (!/^\/media\/[A-Za-z0-9_\-./ ]+\.(jpe?g|png|webp)$/.test(publicPath) || publicPath.includes("..")) return null;
    const buf = readFileSync(join(process.cwd(), "public", publicPath));
    const mime = /\.png$/i.test(publicPath) ? "image/png" : /\.webp$/i.test(publicPath) ? "image/webp" : "image/jpeg";
    return `data:${mime};base64,${buf.toString("base64")}`;
  } catch { return null; }
}

/** `photo:<handle>:<n>` (n from 1) or a /media path to a data URI, using the catalogue's image file names. */
export function catalogueResolver(products: { handle: string; images?: { file: string }[] }[]): ImageResolver {
  return (ref) => {
    if (ref.startsWith("/media/")) return fileImage(ref);
    const m = /^photo:([a-z0-9-]+):(\d{1,2})$/.exec(ref); if (!m) return null;
    const f = products.find((p) => p.handle === m[1])?.images?.[Number(m[2]) - 1]?.file;
    return f ? fileImage(`/media/products/${f}`) : null;
  };
}

const INK = "#0a0a0a"; const PAPER = "#f6f5f2"; const MUTED_ON_DARK = "#a3a3a3"; const MUTED_ON_LIGHT = "#5c5c5c";
const defaultTheme = (t: Slide["template"], i: number): "dark" | "light" => (t === "cover" || t === "photo" || t === "cta" ? "dark" : t === "reminder" ? (i % 2 ? "dark" : "light") : i % 2 ? "light" : "dark");

export function slideElement(deck: Deck, index: number, resolve: ImageResolver): Node {
  const { width: W, height: H } = SIZES[deck.size];
  const u = W / 1080;
  const s = deck.slides[index];
  const theme = s.theme ?? defaultTheme(s.template, index);
  const dark = theme === "dark";
  const bg = dark ? INK : PAPER; const fg = dark ? "#ffffff" : INK; const muted = dark ? MUTED_ON_DARK : MUTED_ON_LIGHT; const rule = dark ? "#2a2a2a" : "#d4d2cc";
  const pad = 84 * u;
  const img = s.image ? resolve(s.image) : null;
  const tall = H / W > 1.5;

  const header = (deck.showBrand !== false || deck.showCounter !== false)
    ? h("div", { justifyContent: "space-between", alignItems: "center", width: "100%", fontSize: 22 * u, letterSpacing: `${0.26 * 22 * u}px`, fontWeight: 600, textTransform: "uppercase", color: fg },
        [h("span", {}, deck.showBrand !== false && !(s.template === "cover" && img) ? "Yaqeen Collective" : ""), h("span", { color: muted, fontWeight: 400, letterSpacing: `${0.12 * 22 * u}px` }, deck.showCounter !== false ? `${index + 1} / ${deck.slides.length}` : "")])
    : h("div", { height: 22 * u }, "");
  const footerText = deck.footer ?? (index < deck.slides.length - 1 ? "Swipe" : "");
  const footer = h("div", { justifyContent: "space-between", alignItems: "center", width: "100%", borderTop: `${Math.max(1, 2 * u)}px solid ${rule}`, paddingTop: 28 * u, fontSize: 22 * u, color: muted, letterSpacing: `${0.12 * 22 * u}px`, textTransform: "uppercase" },
    [h("span", {}, footerText), h("span", {}, index < deck.slides.length - 1 ? "→" : "")]);
  const kicker = s.kicker ? h("div", { fontSize: 24 * u, letterSpacing: `${0.22 * 24 * u}px`, textTransform: "uppercase", color: muted, fontWeight: 600, marginBottom: 28 * u }, s.kicker) : null;
  const body = s.body ? h("div", { fontSize: 36 * u, lineHeight: 1.4, color: muted, marginTop: 36 * u, fontWeight: 400 }, s.body) : null;
  const headline = (size: number, extra: Record<string, unknown> = {}) => h("div", { fontSize: size * u, lineHeight: 1.04, fontWeight: 700, letterSpacing: `${-0.025 * size * u}px`, color: fg, ...extra }, s.headline);

  let main: Node;
  switch (s.template) {
    case "cover":
      main = h("div", { flexDirection: "column", justifyContent: "flex-end", flexGrow: 1 }, [kicker, headline(tall ? 128 : 116), body].filter(Boolean));
      break;
    case "statement":
      main = h("div", { flexDirection: "column", justifyContent: "center", flexGrow: 1 }, [kicker, headline(92), body].filter(Boolean));
      break;
    case "steps":
      main = h("div", { flexDirection: "column", flexGrow: 1, justifyContent: "center" }, [kicker, headline(66, { marginBottom: 56 * u }),
        ...(s.items ?? []).map((t, n) => h("div", { alignItems: "flex-start", marginBottom: 34 * u, paddingTop: 26 * u, borderTop: `${Math.max(1, 2 * u)}px solid ${rule}` },
          [h("span", { width: 120 * u, fontSize: 40 * u, fontWeight: 600, color: muted }, String(n + 1).padStart(2, "0")), h("span", { flex: 1, fontSize: 40 * u, lineHeight: 1.25, color: fg, fontWeight: 400 }, t)]))].filter(Boolean));
      break;
    case "compare":
      main = h("div", { flexDirection: "column", flexGrow: 1, justifyContent: "center" }, [kicker, headline(62, { marginBottom: 56 * u }),
        h("div", { width: "100%" }, (s.columns ?? []).map((c, n) => h("div", { flexDirection: "column", flex: 1, paddingRight: n === 0 ? 32 * u : 0, paddingLeft: n === 1 ? 32 * u : 0, borderLeft: n === 1 ? `${Math.max(1, 2 * u)}px solid ${rule}` : "none" },
          [h("div", { fontSize: 34 * u, fontWeight: 700, color: fg, marginBottom: 30 * u }, c.title), ...c.points.map((p) => h("div", { fontSize: 31 * u, lineHeight: 1.3, color: muted, marginBottom: 22 * u }, p))])))].filter(Boolean));
      break;
    case "reminder":
      main = h("div", { flexDirection: "column", justifyContent: "center", flexGrow: 1 }, [kicker, h("div", { fontSize: 60 * u, lineHeight: 1.22, fontWeight: 600, color: fg, letterSpacing: `${-0.01 * 60 * u}px` }, s.headline), body,
        h("div", { marginTop: 44 * u, fontSize: 26 * u, color: muted, lineHeight: 1.35 }, s.source ?? "")].filter(Boolean));
      break;
    case "photo":
      main = h("div", { flexDirection: "column", flexGrow: 1 }, [
        img ? h("img", { width: W - 2 * pad, height: Math.round((H - 2 * pad) * 0.58), objectFit: "cover", borderRadius: 0 }, undefined, { src: img }) : h("div", { height: Math.round((H - 2 * pad) * 0.58), background: "#161616" }, ""),
        h("div", { flexDirection: "column", marginTop: 40 * u }, [kicker, headline(54), body].filter(Boolean))]);
      break;
    case "cta":
      main = h("div", { flexDirection: "column", justifyContent: "center", flexGrow: 1 }, [kicker, headline(100), body,
        h("div", { marginTop: 60 * u, alignSelf: "flex-start", border: `${Math.max(2, 3 * u)}px solid ${fg}`, padding: `${24 * u}px ${44 * u}px`, fontSize: 34 * u, fontWeight: 600, color: fg }, s.cta ?? "")].filter(Boolean));
      break;
  }
  const bgImage = s.template === "cover" && img ? { backgroundImage: `linear-gradient(180deg, rgba(0,0,0,0.25) 0%, rgba(0,0,0,0.35) 45%, rgba(0,0,0,0.88) 100%), url(${img})`, backgroundSize: "cover", backgroundPosition: "center" } : {};
  return h("div", { width: W, height: H, flexDirection: "column", justifyContent: "space-between", padding: pad, background: bg, color: fg, fontFamily: "Inter", ...bgImage }, [header, h("div", { flexDirection: "column", flexGrow: 1, padding: `${48 * u}px 0` }, [main]), footer]);
}

type ImageResponseCtor = new (el: unknown, opts: { width: number; height: number; fonts: unknown[] }) => { arrayBuffer(): Promise<ArrayBuffer> };
export async function renderSlidePng(deck: Deck, index: number, deps: { ImageResponse: ImageResponseCtor; resolve?: ImageResolver }): Promise<Buffer> {
  const { width, height } = SIZES[deck.size];
  const resolve = deps.resolve ?? ((r: string) => (r.startsWith("/media/") ? fileImage(r) : null));
  const el = slideElement(deck, index, resolve);
  return Buffer.from(await new deps.ImageResponse(el, { width, height, fonts: fonts() }).arrayBuffer());
}

// ─── ZIP (store only) so a whole deck downloads in one click without a dependency ───────────────────────────────────
import { crc32 } from "node:zlib";
export function zipStore(files: { name: string; data: Buffer }[]): Buffer {
  const parts: Buffer[] = []; const central: Buffer[] = []; let offset = 0;
  for (const f of files) {
    const name = Buffer.from(f.name); const crc = crc32(f.data) >>> 0;
    const local = Buffer.alloc(30); local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4); local.writeUInt16LE(0x0800, 6); local.writeUInt16LE(0, 8); local.writeUInt32LE(0, 10); local.writeUInt32LE(crc, 14); local.writeUInt32LE(f.data.length, 18); local.writeUInt32LE(f.data.length, 22); local.writeUInt16LE(name.length, 26);
    parts.push(local, name, f.data);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(0x0800, 8); c.writeUInt32LE(crc, 16); c.writeUInt32LE(f.data.length, 20); c.writeUInt32LE(f.data.length, 24); c.writeUInt16LE(name.length, 28); c.writeUInt32LE(offset, 42);
    central.push(c, name); offset += 30 + name.length + f.data.length;
  }
  const cd = Buffer.concat(central); const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10); end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, cd, end]);
}
