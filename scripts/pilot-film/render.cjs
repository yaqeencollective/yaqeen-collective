/* Renders film.html to numbered JPEG frames with headless Chromium (software WebGL), no paid tool, no upload.
 * Usage: node render.cjs <outDir> [fps=30] [only=t1,t2,...] [threeDir]   (three.js is installed OUTSIDE the repo; pass its parent directory)  */
const http = require("http"), fs = require("fs"), path = require("path");
const { chromium } = require("playwright");
const [, , outDir, fpsArg = "30", only = "", root = process.env.FILM_NODE_ROOT] = process.argv;
if (!outDir || !root) { console.error("usage: node render.cjs <outDir> [fps] [times] with FILM_NODE_ROOT=<dir containing node_modules/three>"); process.exit(1); }
const here = __dirname; fs.mkdirSync(outDir, { recursive: true });
const types = { ".html": "text/html", ".js": "text/javascript" };
const srv = http.createServer((q, r) => { let f = q.url === "/" ? path.join(here, "film.html") : q.url.startsWith("/node_modules/") ? path.join(root, q.url) : path.join(here, q.url); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { "content-type": types[path.extname(f)] || "application/octet-stream" }); fs.createReadStream(f).pipe(r); });
(async () => {
  await new Promise((ok) => srv.listen(0, ok)); const port = srv.address().port;
  const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--disable-gpu-vsync"] });
  const p = await (await b.newContext({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 })).newPage();
  p.on("pageerror", (e) => console.log("pageerror", e.message)); p.on("console", (m) => m.type() === "error" && console.log("console", m.text()));
  await p.goto(`http://127.0.0.1:${port}/`); await p.waitForFunction(() => window.ready, null, { timeout: 120000 }); await p.evaluate(() => document.fonts.ready);
  const fps = Number(fpsArg), dur = await p.evaluate(() => window.DUR);
  const all = Array.from({ length: Math.round(dur * fps) }, (_, i) => i / fps); const from = Number(process.env.FILM_FROM ?? 0), to = Number(process.env.FILM_TO ?? all.length);
  const times = only ? only.split(",").map(Number) : all.slice(from, to);
  const t0 = Date.now();
  for (let i = 0; i < times.length; i++) {
    await p.evaluate((t) => window.frame(t), times[i]);
    const name = only ? `t${times[i].toFixed(2)}.jpg` : `f${String(Math.round(times[i] * fps)).padStart(5, "0")}.jpg`;
    await p.screenshot({ path: path.join(outDir, name), type: "jpeg", quality: 93 });
    if (!only && i % 60 === 0) console.log(`frame ${i}/${times.length} ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  }
  await b.close(); srv.close(); console.log("done", times.length);
})().catch((e) => { console.error(e); process.exit(1); });
