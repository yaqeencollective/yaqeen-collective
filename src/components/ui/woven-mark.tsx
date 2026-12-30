"use client";

import { useEffect, useRef, useState } from "react";
import { Mark } from "@/components/logo";

/**
 * Our story: a woven field of fine points draws together into the brand mark as the visitor scrolls, then, on larger
 * screens, into a working QR code for the WhatsApp Channel. Phones stop at the mark and get the button instead.
 *  • The weave is atmosphere, not a product: it never copies a real pattern or garment.
 *  • The mark is sampled from /brand/mark.svg, and the real vector mark fades in on top once it has formed.
 *  • The points fill the LIGHT squares, so the code is always dark on light; the real, crisp code fades in on top to be scanned.
 *  • The page scrolls normally (CSS sticky, no scroll hijacking).
 *  • Reduced motion, Data Saver, slow connections, no JavaScript or no WebGL: the still mark, then the code and button.
 *  • No dependency. Nothing is created until the section is near the screen, and drawing stops when it leaves.
 */
const VERTEX = `
attribute vec3 cloth; attribute vec2 mark, code; attribute vec4 seed;
uniform vec2 view, clothSize, markSize, markAt, codeSize, codeAt, pointer; uniform float form, turn, time, dpr;
varying vec4 tint;
void main() {
  float f = clamp(form * 1.45 - seed.x * 0.45, 0.0, 1.0); f = f * f * (3.0 - 2.0 * f);
  float swell = sin(cloth.x * 4.0 + time * 0.55) * 0.5 + sin(cloth.y * 5.0 - time * 0.4 + cloth.x * 2.0) * 0.5;
  vec2 a = cloth.xy * clothSize * (1.0 + swell * 0.05) + vec2(swell * 10.0, swell * 26.0);
  vec2 b = mark * markSize + markAt;
  float q = clamp(turn * 1.45 - seed.y * 0.45, 0.0, 1.0); q = q * q * (3.0 - 2.0 * q);
  float loose = max(sin(3.14159 * f), sin(3.14159 * q) * 0.8);
  vec2 p = mix(mix(a, b, f), code * codeSize + codeAt, q);
  float spin = loose * (seed.w - 0.5) * 2.4;
  p = mat2(cos(spin), -sin(spin), sin(spin), cos(spin)) * p + (seed.yz - 0.5) * loose * vec2(min(view.x, view.y * 1.5), view.y) * 0.75;
  vec2 away = p - pointer; float near = 1.0 - smoothstep(0.0, 90.0, length(away));
  p += normalize(away + 0.001) * near * 12.0;
  gl_Position = vec4(p / (view * 0.5), 0.0, 1.0);
  gl_PointSize = dpr * mix(mix(1.9 + swell * 0.6, 1.45, f), 2.1, q) * (0.8 + seed.w * 0.5);
  float edge = smoothstep(1.0, 0.55, abs(cloth.x)) * smoothstep(1.0, 0.55, abs(cloth.y));
  tint = vec4(mix(mix(vec3(0.92), vec3(0.773, 0.675, 0.502), f), vec3(1.0), q), mix((0.72 + swell * 0.28) * edge, 0.95, f));
}`;
const FRAGMENT = `
precision mediump float; varying vec4 tint;
void main() { gl_FragColor = vec4(tint.rgb, tint.a * smoothstep(0.5, 0.25, length(gl_PointCoord - 0.5))); }`;

/** `cells` is row by row, "1" for a dark square. */
export type QrCode = { size: number; cells: string };
const QUIET = 4;

/** Points inside the mark, in -0.5..0.5 of its box (y up). */
async function sampleMark(count: number): Promise<Float32Array> {
  const img = new Image();
  img.src = "/brand/mark.svg";
  await img.decode();
  const w = 345, h = 545;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const x = c.getContext("2d", { willReadFrequently: true })!;
  x.drawImage(img, 0, 0, w, h);
  const data = x.getImageData(0, 0, w, h).data;
  const inside: number[] = [];
  for (let i = 0; i < w * h; i++) if (data[i * 4 + 3] > 127) inside.push(i);
  if (!inside.length) throw new Error("mark not drawn");
  const out = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) {
    const k = inside[Math.floor(Math.random() * inside.length)];
    out[i * 2] = ((k % w) + Math.random()) / w - 0.5;
    out[i * 2 + 1] = 0.5 - (Math.floor(k / w) + Math.random()) / h;
  }
  return out;
}

/** Points inside the light squares of the code, quiet zone included, in -0.5..0.5 of its box (y up). */
function sampleCode(code: QrCode, count: number): Float32Array {
  const side = code.size + QUIET * 2;
  const light: number[] = [];
  for (let i = 0; i < side * side; i++) {
    const x = (i % side) - QUIET, y = Math.floor(i / side) - QUIET;
    const dark = x >= 0 && y >= 0 && x < code.size && y < code.size && code.cells[y * code.size + x] === "1";
    if (!dark) light.push(i);
  }
  const out = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) {
    const k = light[Math.floor(Math.random() * light.length)];
    out[i * 2] = ((k % side) + Math.random()) / side - 0.5;
    out[i * 2 + 1] = 0.5 - (Math.floor(k / side) + Math.random()) / side;
  }
  return out;
}

/** Fine warp and weft threads across -1..1. */
function weave(count: number): Float32Array {
  const out = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const along = Math.random() * 2 - 1;
    const warp = i % 2 === 0;
    const lines = warp ? 74 : 44;
    const thread = (Math.floor(Math.random() * lines) + 0.5) / lines * 2 - 1;
    out[i * 3] = warp ? thread : along;
    out[i * 3 + 1] = warp ? along : thread;
  }
  return out;
}

function setup(gl: WebGLRenderingContext, marks: Float32Array, codes: Float32Array, count: number) {
  const program = gl.createProgram()!;
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, source);
    gl.compileShader(s);
    gl.attachShader(program, s);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  const feed = (name: string, data: Float32Array, size: number) => {
    const at = gl.getAttribLocation(program, name);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, size, gl.FLOAT, false, 0, 0);
  };
  feed("cloth", weave(count), 3);
  feed("mark", marks, 2);
  feed("code", codes, 2);
  feed("seed", Float32Array.from({ length: count * 4 }, Math.random), 4);
  gl.enable(gl.BLEND);
  gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  return (name: string) => gl.getUniformLocation(program, name);
}

/** `code` (default): the dust forms the mark, then a working QR. `mark`: the dust forms the mark and stays, for pages that tell a story rather than ask for an action. */
export function WovenMark({ code, children, action, mode = "code" }: { code: QrCode; children: React.ReactNode; action?: React.ReactNode; mode?: "code" | "mark" }) {
  const section = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const mark = useRef<HTMLDivElement>(null);
  const story = useRef<HTMLDivElement>(null);
  const invite = useRef<HTMLDivElement>(null);
  const tile = useRef<HTMLDivElement>(null);
  const [live, setLive] = useState(false);

  useEffect(() => {
    const el = section.current, cv = canvas.current, mk = mark.current, st = story.current, iv = invite.current, ti = tile.current;
    if (!el || !cv || !mk || !st || !iv || !ti || typeof IntersectionObserver === "undefined") return;
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (reduce.matches || conn?.saveData || /^(slow-2g|2g|3g)$/.test(conn?.effectiveType ?? "")) return;

    let gone = false, started = false, visible = false, raf = 0;
    let draw: ((ms: number) => void) | null = null;
    let gl: WebGLRenderingContext | null = null;
    const pointer = { x: 1e5, y: 1e5 };

    const stop = () => { cancelAnimationFrame(raf); raf = 0; };
    const loop = (ms: number) => { raf = requestAnimationFrame(loop); draw?.(ms); };
    const play = () => { if (visible && draw && !raf) raf = requestAnimationFrame(loop); };
    /** Back to the still mark, for good. */
    const plain = () => { for (const n of [mk, st, iv, ti]) n.style.cssText = ""; };
    const settle = () => { stop(); draw = null; plain(); if (!gone) setLive(false); };

    const start = async () => {
      const count = window.innerWidth < 768 ? 12000 : 24000;
      const marks = await sampleMark(count);
      if (gone) return;
      gl = cv.getContext("webgl", { antialias: false, premultipliedAlpha: false });
      const at = gl && setup(gl, marks, sampleCode(code, count), count);
      if (!gl || !at) return;
      const g = gl;
      const u = Object.fromEntries(["view", "clothSize", "markSize", "markAt", "codeSize", "codeAt", "pointer", "form", "turn", "time", "dpr"].map((n) => [n, at(n)]));
      const wide = window.matchMedia("(min-width: 768px)");
      const ramp = (v: number, from: number, to: number) => Math.min(1, Math.max(0, (v - from) / (to - from)));
      let form = -1, turn = -1;
      draw = (ms) => {
        const box = cv.getBoundingClientRect(), m = mk.getBoundingClientRect(), s = el.getBoundingClientRect();
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const w = Math.round(box.width * dpr), h = Math.round(box.height * dpr);
        if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; g.viewport(0, 0, w, h); }
        const through = -s.top / Math.max(1, s.height - box.height);
        const two = wide.matches;
        const toMark = two ? ramp(through, 0.02, 0.38) : ramp(through, 0.02, 0.74);
        const toCode = two && mode === "code" ? ramp(through, 0.54, 0.88) : 0;
        form = form < 0 ? toMark : form + (toMark - form) * 0.14;
        turn = turn < 0 ? toCode : turn + (toCode - turn) * 0.14;
        mk.style.opacity = String(ramp(form, 0.93, 0.99) * (1 - ramp(turn, 0, 0.05)));
        st.style.opacity = two ? String(1 - ramp(turn, 0, 0.3)) : "";
        st.style.filter = two && turn > 0.002 ? `blur(${(ramp(turn, 0, 0.3) * 14).toFixed(1)}px)` : "";
        iv.style.opacity = two ? String(ramp(turn, 0.6, 0.9)) : "";
        iv.style.filter = two && turn < 0.9 ? `blur(${((1 - ramp(turn, 0.6, 0.9)) * 14).toFixed(1)}px)` : "";
        iv.style.pointerEvents = two && turn < 0.6 ? "none" : "";
        ti.style.opacity = two ? String(ramp(turn, 0.9, 0.98)) : "";
        const c = ti.getBoundingClientRect();
        g.uniform2f(u.view, box.width, box.height);
        g.uniform2f(u.clothSize, Math.min(Math.max(box.width * 0.42, 240), 560), box.height * 0.42);
        g.uniform2f(u.markSize, m.width, m.height);
        g.uniform2f(u.markAt, m.left + m.width / 2 - box.left - box.width / 2, box.height / 2 - (m.top + m.height / 2 - box.top));
        g.uniform2f(u.codeSize, c.width, c.height);
        g.uniform2f(u.codeAt, c.left + c.width / 2 - box.left - box.width / 2, box.height / 2 - (c.top + c.height / 2 - box.top));
        g.uniform2f(u.pointer, pointer.x - box.left - box.width / 2, box.height / 2 - (pointer.y - box.top));
        g.uniform1f(u.form, form);
        g.uniform1f(u.turn, turn);
        g.uniform1f(u.time, ms / 1000);
        g.uniform1f(u.dpr, dpr);
        g.clearColor(0, 0, 0, 0);
        g.clear(g.COLOR_BUFFER_BIT);
        g.drawArrays(g.POINTS, 0, count);
      };
      setLive(true);
      play();
    };

    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (!visible) return stop();
      if (!started) { started = true; start().catch(settle); }
      play();
    }, { rootMargin: "60% 0px" });
    io.observe(el);

    const move = (e: PointerEvent) => { if (e.pointerType === "mouse") { pointer.x = e.clientX; pointer.y = e.clientY; } };
    window.addEventListener("pointermove", move, { passive: true });
    cv.addEventListener("webglcontextlost", settle);
    reduce.addEventListener("change", settle);
    return () => {
      gone = true;
      stop();
      io.disconnect();
      window.removeEventListener("pointermove", move);
      cv.removeEventListener("webglcontextlost", settle);
      reduce.removeEventListener("change", settle);
      plain();
    };
  }, [code, mode]);

  /** Keyboard users who tab to the button are taken to the moment it belongs to. */
  const reach = () => {
    const el = section.current;
    if (live && el && el.getBoundingClientRect().bottom > window.innerHeight + 4) el.scrollIntoView({ block: "end" });
  };

  const side = code.size + QUIET * 2;
  let dark = "";
  for (let i = 0; i < code.cells.length; i++) if (code.cells[i] === "1") dark += `M${(i % code.size) + QUIET} ${Math.floor(i / code.size) + QUIET}h1v1h-1z`;
  const layer = live ? "md:absolute md:inset-0" : "";

  return (
    <section ref={section} className={`border-t border-line ${live ? (mode === "code" ? "h-[190svh] md:h-[320svh]" : "h-[170svh] md:h-[220svh]") : ""}`}>
      <div className={`flex flex-col items-center justify-center px-[var(--pad)] text-center ${live ? "sticky top-0 h-svh overflow-hidden" : "relative py-[clamp(4rem,9vw,7rem)]"}`}>
        <canvas ref={canvas} aria-hidden="true" className={`pointer-events-none absolute inset-0 size-full ${live ? "" : "invisible"}`} />
        <div className={`relative flex flex-col items-center justify-center ${layer}`}>
          <div ref={mark} className="flex"><Mark metal className="h-[clamp(11rem,34svh,20rem)]" /></div>
          <div ref={story} className="mt-8">{children}</div>
        </div>
        <div ref={invite} onFocus={reach} className={`${mode === "mark" ? "hidden " : ""}relative mt-8 flex flex-col items-center justify-center ${live ? "md:mt-0" : "md:mt-20"} ${layer}`}>
          <div ref={tile} className="hidden size-[clamp(14rem,38svh,20rem)] md:block">
            <svg viewBox={`0 0 ${side} ${side}`} role="img" aria-label="QR code for the Yaqeen WhatsApp Channel" shapeRendering="crispEdges" className="size-full">
              <rect width={side} height={side} fill="#fff" />
              <path d={dark} fill="#000" />
            </svg>
          </div>
          {action}
        </div>
      </div>
    </section>
  );
}
