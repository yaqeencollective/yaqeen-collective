#!/usr/bin/env node
/**
 * Local 9:16 video assembly with ffmpeg: free, offline, no model, no upload.
 *   node scripts/render-video.mjs docs/samples/video-al-mukallah.json out/video/al-mukallah.mp4
 *
 * HONEST LABEL: this is a "motion slideshow": your own photographs (and any vertical clips you supply) with a slow push-in, captions in Inter,
 * crossfades and a brand outro. It is NOT cinematic footage and NOT generated video. It is a practical, free way to turn approved stills into a
 * postable vertical video. Premium cinematic footage needs real filming, or a separately approved generation tool (docs/VIDEO_PIPELINE.md).
 *
 * Spec: { title, fps?, fade?, clips: [{ src, seconds, caption? }], intro?: { text, seconds }, outro: { text, seconds, sub? } }
 * `src` is a photograph under public/media (e.g. /media/products/xyz.jpg), a catalogue ref photo:<handle>:<n>, or a local .mp4/.mov/.webm path.
 * No audio is produced (silent). Add licensed audio inside the platform's own audio library when posting.
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";

const [, , specPath, outPath = "out/video/out.mp4"] = process.argv;
if (!specPath) { console.error("Usage: render-video.mjs <spec.json> [out.mp4]"); process.exit(1); }
const spec = JSON.parse(fs.readFileSync(specPath, "utf8"));
const W = 1080, H = 1920, FPS = spec.fps ?? 30, FADE = spec.fade ?? 0.5;
const FONT = path.resolve("src/lib/carousel/fonts/Inter-SemiBold.otf");
const FONT_REG = path.resolve("src/lib/carousel/fonts/Inter-Regular.otf");
const STYLE = /!|[—–]|\p{Extended_Pictographic}/u;
const catalogue = JSON.parse(fs.readFileSync("data/catalogue.json", "utf8")); const products = catalogue.products ?? catalogue;

function resolve(src) {
  const m = /^photo:([a-z0-9-]+):(\d{1,2})$/.exec(src);
  if (m) { const f = products.find((p) => p.handle === m[1])?.images?.[Number(m[2]) - 1]?.file; if (!f) throw new Error(`No such catalogue photo: ${src}`); return { file: path.resolve("public/media/products", f), video: false }; }
  if (/^\/media\/[A-Za-z0-9_\-./ ]+\.(jpe?g|png|webp)$/.test(src) && !src.includes("..")) return { file: path.resolve("public", "." + src), video: false };
  if (/\.(mp4|mov|webm)$/i.test(src) && fs.existsSync(src)) return { file: path.resolve(src), video: true };
  throw new Error(`Unsupported or missing source (use your own photo or a local vertical clip): ${src}`);
}
const wrap = (t, n) => t.split(/\s+/).reduce((l, w) => { const last = l[l.length - 1]; if (last !== undefined && (last + " " + w).length <= n) l[l.length - 1] = last + " " + w; else l.push(w); return l; }, []).join("\n");

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "yq-video-"));
let n = 0; const textFile = (t) => { const f = path.join(tmp, `t${n++}.txt`); fs.writeFileSync(f, t); return f; };
const esc = (p) => p.replace(/\\/g, "/").replace(/:/g, "\\:");
const segs = [];
if (spec.intro) segs.push({ kind: "card", seconds: spec.intro.seconds ?? 2, text: spec.intro.text, sub: spec.intro.sub });
for (const c of spec.clips ?? []) { const r = resolve(c.src); segs.push({ kind: r.video ? "video" : "image", seconds: c.seconds ?? 3, caption: c.caption, ...r }); }
segs.push({ kind: "card", seconds: spec.outro?.seconds ?? 2.5, text: spec.outro?.text ?? "Yaqeen Collective", sub: spec.outro?.sub });
for (const s of segs) for (const t of [s.caption, s.text, s.sub]) if (t && STYLE.test(t)) { console.error(`House style: no exclamation marks, emoji or dashes in "${t}"`); process.exit(2); }
if (segs.length < 2 || segs.length > 20) { console.error("A video needs between 1 and 18 clips."); process.exit(2); }

const inputs = []; const filters = [];
segs.forEach((s, i) => {
  const d = s.seconds + FADE;   // extra tail so the crossfade has frames to blend
  if (s.kind === "card") {
    inputs.push("-f", "lavfi", "-t", String(d), "-i", `color=c=0a0a0a:s=${W}x${H}:r=${FPS}`);
    let f = `[${i}:v]format=yuv420p`;
    f += `,drawtext=fontfile='${esc(FONT)}':textfile='${esc(textFile(wrap(s.text.toUpperCase(), 18)))}':expansion=none:fontcolor=white:fontsize=${s.text.length > 24 ? 64 : 84}:x=(w-text_w)/2:y=(h-text_h)/2-40:alpha='min(1,t/0.5)'`;
    if (s.sub) f += `,drawtext=fontfile='${esc(FONT_REG)}':textfile='${esc(textFile(s.sub))}':expansion=none:fontcolor=0xa3a3a3:fontsize=40:x=(w-text_w)/2:y=h/2+110:alpha='min(1,max(0,(t-0.3)/0.5))'`;
    filters.push(`${f}[v${i}]`);
  } else if (s.kind === "image") {
    inputs.push("-loop", "1", "-framerate", String(FPS), "-t", String(d), "-i", s.file);
    // blurred, darkened full-frame copy behind; the whole photograph, un-cropped, pushed in slowly in front
    let f = `[${i}:v]split=2[bg${i}][fg${i}];[bg${i}]scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},boxblur=40:6,eq=brightness=-0.18[b${i}];`;
    f += `[fg${i}]scale=w='${W}*(1+0.06*t/${d})':h=-2:eval=frame[f${i}];[b${i}][f${i}]overlay=x='(W-w)/2':y='(H-h)/2-60':eval=frame,format=yuv420p`;
    if (s.caption) f += `,drawtext=fontfile='${esc(FONT)}':textfile='${esc(textFile(wrap(s.caption, 26)))}':expansion=none:fontcolor=white:fontsize=54:line_spacing=10:x=(w-text_w)/2:y=h*0.80:box=1:boxcolor=black@0.55:boxborderw=26:alpha='min(1,max(0,(t-0.3)/0.4))'`;
    filters.push(`${f}[v${i}]`);
  } else {
    inputs.push("-t", String(d), "-i", s.file);
    let f = `[${i}:v]scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},fps=${FPS},format=yuv420p`;
    if (s.caption) f += `,drawtext=fontfile='${esc(FONT)}':textfile='${esc(textFile(wrap(s.caption, 26)))}':expansion=none:fontcolor=white:fontsize=54:line_spacing=10:x=(w-text_w)/2:y=h*0.80:box=1:boxcolor=black@0.55:boxborderw=26`;
    filters.push(`${f}[v${i}]`);
  }
});
// crossfade chain
let last = "v0"; let acc = segs[0].seconds;
for (let i = 1; i < segs.length; i++) {
  const out = i === segs.length - 1 ? "vout" : `x${i}`;
  filters.push(`[${last}][v${i}]xfade=transition=fade:duration=${FADE}:offset=${(acc).toFixed(3)}[${out}]`);
  last = out; acc += segs[i].seconds;
}
if (segs.length === 1) filters.push(`[v0]null[vout]`);
const total = segs.reduce((s, x) => s + x.seconds, 0);
fs.mkdirSync(path.dirname(outPath), { recursive: true });
const args = ["-y", "-hide_banner", "-loglevel", "error", ...inputs, "-filter_complex", filters.join(";"), "-map", "[vout]", "-an", "-t", total.toFixed(2), "-r", String(FPS), "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p", "-movflags", "+faststart", outPath];
const r = spawnSync("ffmpeg", args, { stdio: ["ignore", "inherit", "inherit"] });
fs.rmSync(tmp, { recursive: true, force: true });
if (r.status !== 0) { console.error("ffmpeg failed"); process.exit(3); }
const meta = { title: spec.title ?? null, classification: "local_motion_slideshow", note: "Your own photographs with a slow push-in, captions and crossfades. Not cinematic footage and not AI-generated.", width: W, height: H, fps: FPS, seconds: Number(total.toFixed(2)), audio: "none (add licensed audio in the platform)", sources: segs.filter((s) => s.file).map((s) => path.relative(process.cwd(), s.file)), bytes: fs.statSync(outPath).size, rendered_on: new Date().toISOString().slice(0, 10) };
fs.writeFileSync(outPath.replace(/\.mp4$/, ".json"), JSON.stringify(meta, null, 2));
console.log(`Wrote ${outPath}: ${meta.seconds}s, ${(meta.bytes / 1e6).toFixed(2)} MB, ${W}x${H} @ ${FPS}fps`);
