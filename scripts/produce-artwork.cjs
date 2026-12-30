/* Artwork production system. Turns verified editorial items (the content of editorial_items.payload, or a package JSON) into finished static graphics and carousels in the approved
   Refined Heritage style: flat black / ivory / charcoal with one flat gold, Inter, system Naskh Arabic, hairline rules (scripts/lib/cream.cjs).
   Rules: religious wording is copied exactly (nothing is shortened, reworded or generated); Quranic Arabic is typeset from the supplied text, never image-generated, and is held out of the image
   (with the Arabic going in the caption) when it carries annotation marks the system font cannot draw; an automatic quality check measures overflow, overlap, minimum size and that the exact text is
   present. A passing check does NOT approve or publish anything: the item moves to "in production" until a person inspects the contact sheet and marks the artwork finished.
   Usage: node scripts/produce-artwork.cjs <items.json> [outDir]   (items.json: {items:[...]} or [...] in the import format of docs/EDITORIAL_IMPORT.md)
   Output: <outDir>/<id>-<n>.png, qc.json, contact-sheet.png and updates.sql (UPDATE ... WHERE only) to attach the files. */
const { fs, chromium, top, foot, row, BASE, foil, surahCite } = require("./lib/cream.cjs");
const path = require("path");
const input = process.argv[2]; if (!input) { console.error("Usage: node scripts/produce-artwork.cjs <items.json> [outDir]"); process.exit(1); }
const j = JSON.parse(fs.readFileSync(input, "utf8")); const items = Array.isArray(j) ? j : j.items;
const outDir = process.argv[3] || "public/media/editorial/" + (j.package?.id || "week"); fs.mkdirSync(outDir, { recursive: true });
const risky = /[\u06D6-\u06ED\u08D3-\u08FF\u06DD]/;
const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;");
const hash = (s) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
const THEMES = ["", "<!--light-->", "<!--stone-->"];
const AR = (t, size, align = "right", mt = 40) => `<div class=ar style="font-size:${size}px;line-height:1.8;margin-top:${mt}px;text-align:${align}">${esc(t)}</div>`;
const sizeFor = (t, big = 112) => (t.length > 150 ? 56 : t.length > 110 ? 64 : t.length > 70 ? 78 : t.length > 36 ? 94 : big);
const safeAr = (it) => (it.arabic && it.arabic.length < 130 && !risky.test(it.arabic) ? it.arabic : "");
const refLine = (it) => surahCite(it.reference || "") + (it.translator ? ` · ${it.translator}` : "");
const kickOf = (it) => it.kicker || ({ jumuah: "Jumu'ah", quran: "Qur'an", hadith: "Hadith", sunnah: "Everyday Sunnah", seerah: "Seerah", education: "Learn", community: "Community", giveaway: "Giveaway", product: "Yaqeen" })[kind(it)] || it.category || "Yaqeen";
const kind = (it) => { const c = `${it.category} ${it.format} ${it.title}`.toLowerCase(); return /jumu/.test(c) ? "jumuah" : /giveaway|draw/.test(c) ? "giveaway" : /community|announce/.test(c) ? "community" : /product|lifestyle|djellaba|shemagh|kufi|thobe|gift/.test(c) ? "product" : /seerah/.test(c) ? "seerah" : /sunnah/.test(c) ? "sunnah" : /hadith/.test(c) || /bukhari|muslim/i.test(it.reference || "") ? "hadith" : /qur|tafsir|surah/.test(c) || /qur'an/i.test(it.reference || "") ? "quran" : "education"; };
const text = (it) => it.graphicText || it.translation || it.hook || it.title;

// ---- single-slide compositions (each returns the inner html; theme marker is added by the caller) ----
const T = {
  statement: (it, o) => `${top()}<div style="position:absolute;left:96px;right:96px;top:300px"><div class=k>${esc(kickOf(it))}</div>${safeAr(it) ? AR(safeAr(it), 72) : ""}<div class=h style="font-size:${sizeFor(text(it))}px;margin-top:${safeAr(it) ? 44 : 60}px;letter-spacing:-.045em">${esc(text(it))}</div></div>${foot(70, esc(refLine(it) || "Yaqeen Collective"), "")}`,
  plate: (it) => `${top()}<div style="position:absolute;left:96px;right:96px;top:290px;text-align:center"><div class=k style="justify-content:center">${esc(kickOf(it))}</div>${safeAr(it) ? AR(safeAr(it), 96, "center", 56) : ""}<div style="height:1px;background:rgba(127,127,127,.35);margin:52px auto;width:120px"></div><div class=h style="font-size:${Math.min(sizeFor(text(it)), 84)}px;letter-spacing:-.04em">${esc(text(it))}</div></div>${foot(70, esc(refLine(it) || "Yaqeen Collective"), "")}`,
  split: (it) => `${top()}<div style="position:absolute;left:96px;right:96px;top:262px"><div class=k>${esc(kickOf(it))}</div><div class=h style="font-size:${Math.min(sizeFor(it.hook || it.title, 104), 104)}px;margin-top:34px;letter-spacing:-.05em">${esc(it.hook || it.title)}</div></div><div style="position:absolute;left:0;right:0;top:830px;bottom:0;background:#EDE3CC;color:#0B0A09"><div style="position:absolute;left:96px;right:96px;top:54px"><div style="font-size:${text(it).length > 120 ? 36 : 46}px;line-height:1.18;font-weight:600;letter-spacing:-.035em">${esc(text(it))}</div></div><div style="position:absolute;left:96px;right:96px;bottom:44px;font-size:22px;color:#5b5240">${esc(refLine(it) || "Yaqeen Collective")}</div></div>`,
  index: (it) => `${top()}<div style="position:absolute;left:96px;right:96px;top:290px"><div class=k>${esc(kickOf(it))}</div><div class=h style="font-size:${Math.min(sizeFor(it.hook || it.title, 112), 112)}px;margin-top:34px">${esc(it.hook || it.title)}</div><div class=s>${esc(it.relevance || "")}</div></div>${foot(70, esc(refLine(it) || "Yaqeen Collective"), "")}`,
  announce: (it) => `${top()}<div style="position:absolute;left:96px;right:96px;top:300px"><div class=k>${esc(kickOf(it))}</div><div class=h style="font-size:${Math.min(sizeFor(it.hook || it.title, 150), 150)}px;margin-top:40px;letter-spacing:-.05em">${esc(it.hook || it.title)}</div><div class=s>${esc(it.graphicText || it.caption.split("\n")[0])}</div>${it.cta ? `<div class=pill>${esc(it.cta)}</div>` : ""}</div>${foot(70, "Yaqeen Collective", esc(it.cta ? "link in bio" : ""))}`,
};
const VARIANTS = { quran: ["statement", "plate", "split"], hadith: ["plate", "statement", "split"], jumuah: ["split", "plate", "statement"], sunnah: ["statement", "index", "split"], seerah: ["index", "split", "statement"], education: ["index", "split", "statement"], community: ["announce"], giveaway: ["announce"], product: ["split", "announce"] };

// ---- carousel slide kinds ----
const slideHtml = (s, n, N, it) => `${top(`<span class=no>0${n} / 0${N}</span>`)}<div style="position:absolute;left:96px;right:96px;top:${s.rows ? 300 : 320}px"><div class=k>${esc(s.kick || "")}</div>${s.ar && !risky.test(s.ar) ? AR(s.ar, 66) : ""}<div class=h style="font-size:${s.small || (s.head || "").length > 90 ? 62 : (s.head || "").length > 40 ? 90 : 118}px;line-height:${(s.head || "").length > 90 ? 1.1 : .96};margin-top:44px;letter-spacing:-.045em">${s.head || ""}</div>${s.sub ? `<div class=s>${s.sub}</div>` : ""}${s.src ? `<div class=s style="font-size:28px;margin-top:34px;color:#8f8468">${s.src}</div>` : ""}${s.rows ? `<div class=rc style="margin-top:44px">${s.rows.map(([a, b]) => row(a, b)).join("")}<div class=rule></div></div>` : ""}</div><div class=dots style="bottom:128px">${Array.from({ length: N }, (_, i) => `<i class="${i + 1 === n ? "on" : ""}"></i>`).join("")}</div>${foot(70, esc(refLine(it) || "Yaqeen Collective"), "")}`;
const autoSlides = (it) => { const k = kind(it); const s = [{ kick: kickOf(it), head: esc(it.hook || it.title), sub: esc(it.relevance || "") }];
  if (it.translation) s.push({ kick: k === "hadith" ? "The hadith" : "The ayah", ar: safeAr(it), head: esc(it.translation), small: true, src: esc(refLine(it)) });
  if (it.context) s.push({ kick: "Context", head: esc(it.context), small: true });
  if (it.tafsir?.quote) s.push({ kick: "Tafsir", head: esc(it.tafsir.quote), small: true, src: esc(`${it.tafsir.work}${it.tafsir.scholar ? ", " + it.tafsir.scholar : ""}`) });
  if (it.practicalLesson) s.push({ kick: "A reflection", head: esc(it.practicalLesson), sub: "Our reflection, not a ruling." });
  s.push({ kick: "Sources", head: "Where this is from.", rows: [[esc(it.reference || ""), esc((it.sources || [])[0]?.replace(/^https?:\/\//, "") || "")], ["Translation", esc(it.translator || "")], ["Grade", esc(it.grade || "n/a")]].filter((r) => r[0]) }); return s; };

(async () => {
  const b = await chromium.launch(); const qc = {}, sql = [], made = [];
  for (const [idx, it] of items.entries()) {
    const id = it.id; const k = kind(it); const wantStory = /story|reel|short|tiktok|vertical/i.test(`${it.format} ${it.platform}`) || ["tiktok", "youtube"].includes(it.platform); const H = wantStory ? 1920 : 1350;
    const carousel = /carousel|^c\b|^d\b/i.test(it.format || "") || (it.slides && it.slides.length);
    const slides = carousel ? (it.slides && it.slides.length ? it.slides.map((s) => ({ ...s, head: s.head ? s.head : esc(s.text || ""), sub: s.sub })) : autoSlides(it)) : [null];
    const variants = VARIANTS[k]; const v = variants[hash(id) % variants.length];
    const files = [], checks = [];
    for (const [n, s] of slides.entries()) {
      const theme = THEMES[(hash(id) + n + (carousel ? 0 : idx)) % 3]; const html = carousel ? slideHtml(s, n + 1, slides.length, it) : T[v](it);
      const p = await b.newPage({ viewport: { width: 1080, height: H } }); await p.setContent(`<!doctype html><meta charset=utf-8><style>${BASE}body{width:1080px;height:${H}px}</style>${foil(theme + html)}`);
      if (theme.includes("light")) await p.evaluate(() => document.body.classList.add("light")); if (theme.includes("stone")) await p.evaluate(() => document.body.classList.add("stone"));
      await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(150);
      const m = await p.evaluate(() => {
        const r = (e) => e.getBoundingClientRect(), foot = document.querySelector(".foot"), ft = foot ? r(foot).top : innerHeight - 60; const blocks = [...document.querySelectorAll(".k,.h,.s,.ar,.rc,.pill")]; const bottoms = blocks.map((e) => r(e).bottom);
        const sizes = [...document.querySelectorAll(".k,.h,.s,.ar,.r,.pill,.foot")].map((e) => parseFloat(getComputedStyle(e).fontSize)); const over = blocks.some((e) => r(e).right > 1080 - 60 || r(e).left < 60);
        return { maxBottom: Math.max(0, ...bottoms), footTop: ft, minFont: Math.min(...sizes), overflowX: over, text: document.body.innerText.replace(/\s+/g, " ") };
      });
      const name = `${id}-${n + 1}.png`; await p.screenshot({ path: path.join(outDir, name) }); await p.close(); files.push(name);
      const issues = []; if (m.maxBottom > m.footTop - 20) issues.push("text reaches the footer (overflow or overlap)"); if (m.overflowX) issues.push("text outside the safe margin"); if (m.minFont < 22) issues.push(`smallest type ${m.minFont}px`);
      const must = !carousel ? [it.graphicText || it.translation].filter(Boolean) : []; for (const t of must) if (!m.text.includes(String(t).replace(/\s+/g, " ").trim())) issues.push("exact text not found in the image (it was altered or cut)");
      checks.push({ file: name, issues });
    }
    const held = it.arabic && !safeAr(it) ? "Arabic not set in the image (annotation marks or length); put it in the caption" : null;
    qc[id] = { kind: k, composition: carousel ? "carousel" : v, size: `1080x${H}`, files, checks, pass: checks.every((c) => !c.issues.length), arabicNote: held };
    sql.push(`update editorial_items set payload = jsonb_set(payload, '{assets}', '${JSON.stringify(files.map((f) => `/${outDir.replace(/^public\//, "")}/${f}`)).replace(/'/g, "''")}'::jsonb), creative = 'in_production', updated_at = now() where item_id = '${id.replace(/'/g, "''")}';`);
    made.push(...files);
  }
  fs.writeFileSync(path.join(outDir, "qc.json"), JSON.stringify(qc, null, 1)); fs.writeFileSync(path.join(outDir, "updates.sql"), sql.join("\n") + "\n");
  // contact sheet for a person to inspect before marking artwork finished
  const sheet = await b.newPage({ viewport: { width: 1800, height: 1000 } }); const imgs = made.map((f) => "data:image/png;base64," + fs.readFileSync(path.join(outDir, f)).toString("base64"));
  await sheet.setContent(`<body style="margin:0;background:#222;display:flex;flex-wrap:wrap;gap:10px;padding:10px">${imgs.map((s) => `<img src="${s}" style="height:420px">`).join("")}</body>`); await sheet.screenshot({ path: path.join(outDir, "contact-sheet.png"), fullPage: true });
  await b.close(); const failed = Object.entries(qc).filter(([, v]) => !v.pass);
  console.log(`produced ${made.length} images for ${items.length} items in ${outDir}; automatic checks: ${items.length - failed.length} pass, ${failed.length} need attention${failed.length ? " (" + failed.map(([k]) => k).join(", ") + ")" : ""}`);
})();
