"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useBag } from "@/context/bag-context";
import { cmToFtIn, formatFtIn, ftInToCm, lengthComparison, suggestSize, type SizeGuide } from "@/lib/size-guide";
import { track } from "./analytics";
import { WinterDropForm } from "./winter-drop-form";

export type Offer = { showPrices: boolean; preorderPence: number | null; earlyPence: number | null; standardPence: number | null; registerPence?: number | null; delivery: string | null; preorderOpen: boolean; limit: number; productHandle: string; productTitle: string; variants: { id: string; colour: string; size: string; title: string }[] };
type Img = { src: string; alt: string; concept?: boolean; colour?: string; view?: string };
const VIEWS: { key: string; label: string }[] = [{ key: "front", label: "Front embroidery" }, { key: "cuff", label: "Sleeve and cuff" }, { key: "hood", label: "Hood from behind" }, { key: "hem", label: "Bottom hem and fabric" }];
const SWATCH: Record<string, string> = { Black: "#0b0b0c", "Charcoal grey": "#8b9096", Grey: "#8b9096", Navy: "#1d3a70" };
const swatchLabel = (c: string) => (c === "Charcoal grey" ? "Grey" : c === "Navy" ? "Navy Blue" : c);

const money = (p: number | null) => (p === null ? "" : `£${(p / 100).toFixed(2)}`);
const moneyShort = (p: number) => (p % 100 === 0 ? `£${p / 100}` : money(p));
const input = "h-12 w-full min-w-0 rounded-full border border-line-strong bg-transparent px-5 text-[16px] text-white focus:border-white";
const chip = "press inline-flex min-h-11 min-w-[3.25rem] items-center justify-center rounded-full border px-4 text-meta font-medium transition-colors duration-[var(--dur-ui)]";

/**
 * The Winter Collection product experience: gallery (four photographs per colour, swatches, swipe, enlarge), then colour, size with garment length, a size
 * finder, quantity and the pre-order or free-registration step. Pre-orders are a separate, clearly priced purchase that only opens when the founder opens it;
 * free registration never reserves stock. Imagery is flagged as concept imagery until real product photography exists.
 */
export function WinterDropExperience({ colours, sizes, images, consentText, open, intentPrice, privacy, initialColour, guide, offer }: { initialColour?: string; colours: string[]; sizes: string[]; images: Img[]; consentText: string; open: boolean; intentPrice: string | null; privacy: React.ReactNode; guide: SizeGuide; offer: Offer }) {
  const router = useRouter(); const { dispatch } = useBag();
  const [colour, setColour] = useState(initialColour ?? colours[0] ?? ""); const [confirmed, setConfirmed] = useState(false);   // Black is shown first, but the customer must tap a swatch to choose it
  const [view, setView] = useState(0); const [zoom, setZoom] = useState(false);
  const [size, setSize] = useState(""); const [qty, setQty] = useState(1); const [barOn, setBarOn] = useState(false);
  const forColour = (c: string) => VIEWS.map((v) => images.find((im) => im.colour === c && im.view === v.key)).filter(Boolean) as Img[];
  const shown = forColour(colour); const cur = shown[Math.min(view, shown.length - 1)];
  const concept = images.some((i) => i.concept);
  const go = useCallback((d: number) => setView((v) => (v + d + shown.length) % Math.max(1, shown.length)), [shown.length]);
  const drag = useRef<{ x: number } | null>(null); const moved = useRef(false);
  const row = guide.rows.find((r) => r.size === size);
  const variant = offer.variants.find((v) => v.colour === colour && v.size === size);
  const canPreorder = offer.preorderOpen && confirmed && Boolean(row?.confirmed && row.available) && Boolean(variant) && size !== "Not sure";
  const price = offer.showPrices ? money(offer.preorderPence) : "";

  useEffect(() => { const t = window.setTimeout(() => { for (const im of images) { const i = new window.Image(); i.src = im.src; } }, 1500); return () => window.clearTimeout(t); }, [images]);
  useEffect(() => { if (!zoom) return; const k = (e: KeyboardEvent) => { if (e.key === "Escape") setZoom(false); if (e.key === "ArrowRight") go(1); if (e.key === "ArrowLeft") go(-1); }; window.addEventListener("keydown", k); document.body.style.overflow = "hidden"; return () => { window.removeEventListener("keydown", k); document.body.style.overflow = ""; }; }, [zoom, go]);
  useEffect(() => { const on = () => setBarOn(window.scrollY > 520); on(); window.addEventListener("scroll", on, { passive: true }); return () => window.removeEventListener("scroll", on); }, []);
  const down = (e: React.PointerEvent) => { drag.current = { x: e.clientX }; moved.current = false; };
  const up = (e: React.PointerEvent) => { const d = drag.current; drag.current = null; if (!d) return; const dx = e.clientX - d.x; if (Math.abs(dx) > 40) { moved.current = true; go(dx < 0 ? 1 : -1); } };
  const pickColour = (c: string) => { setColour(c); setConfirmed(true); track("winter_colour", { handle: c }); };
  const pickSize = (z: string) => { setSize(z); track("winter_size", { handle: z }); };

  function preorder() {
    if (!canPreorder || !variant || offer.preorderPence === null) return;
    dispatch({ type: "ADD", item: { variantId: variant.id, productHandle: offer.productHandle, productTitle: offer.productTitle, variantTitle: `${colour} / ${size}`, price: { amount: (offer.preorderPence / 100).toFixed(2), currencyCode: "GBP" }, image: cur ? { url: cur.src, alt: cur.alt } : undefined, quantity: qty } });
    track("winter_preorder_start", { handle: `${colour} / ${size}` }); router.push("/cart");
  }
  const toRegister = () => document.getElementById("join")?.scrollIntoView({ behavior: "smooth", block: "start" });

  if (!cur) return null;
  return (
    <div className="mx-auto grid max-w-6xl gap-8 md:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] md:gap-14">
      <div className="md:sticky md:top-24 md:self-start">
        <div className="relative aspect-[4/5] max-h-[68svh] w-full touch-pan-y select-none overflow-hidden bg-[#0a0a0a] md:max-h-none" onPointerDown={down} onPointerUp={up} onPointerCancel={() => { drag.current = null; }}>
          <button type="button" aria-label={`Enlarge: ${cur.alt}`} onClick={() => { if (!moved.current) setZoom(true); }} className="absolute inset-0 z-10 cursor-zoom-in" />
          <Image key={cur.src} src={cur.src} alt={cur.alt} fill priority sizes="(min-width:768px) 560px, 100vw" className="animate-swap object-cover" draggable={false} />
          {concept && <span className="pointer-events-none absolute bottom-3 left-3 z-20 rounded-full bg-black/60 px-3 py-1 text-fine text-silver backdrop-blur">Concept imagery</span>}
          <span className="pointer-events-none absolute right-3 top-3 z-20 text-fine text-silver/80" aria-hidden>{view + 1} / {shown.length}</span>
        </div>
        <div className="mt-3 grid grid-cols-4 gap-2" role="group" aria-label="Photographs">
          {shown.map((im, i) => (
            <button key={im.src} type="button" aria-label={VIEWS[i]?.label ?? `View ${i + 1}`} aria-current={i === view} onClick={() => setView(i)} className={`relative aspect-square overflow-hidden border transition-colors duration-[var(--dur-ui)] ${i === view ? "border-white" : "border-line opacity-70 hover:opacity-100"}`}>
              <Image src={im.src} alt="" fill sizes="120px" className="object-cover" />
            </button>
          ))}
        </div>
        {concept && <p className="mt-3 text-fine text-ash">Concept imagery. Final product photography to follow; fabric, colour and detailing may differ slightly.</p>}
      </div>

      <div>
        <p className="t-label mb-3 text-gold">The Winter Collection</p>
        <h1 className="t-sub text-white md:text-[2rem] md:leading-tight">Moroccan Hooded Djellabas</h1>
        <p className="mt-2 text-ui text-white">Traditional Craft. Winter Comfort.</p>
        <p className="mt-2 max-w-md text-ui text-silver">Discover our Moroccan hooded djellabas. Designed for the colder months with a timeless, relaxed silhouette.</p>

        <fieldset className="mt-7">
          <legend className="mb-3 flex w-full justify-between text-meta"><span className="font-medium text-white">Colour</span><span className="text-silver">{confirmed ? swatchLabel(colour) : `${swatchLabel(colour)} shown. Tap a colour to choose`}</span></legend>
          <div className="flex gap-4">{colours.map((c) => (
            <button key={c} type="button" aria-label={swatchLabel(c)} aria-pressed={confirmed && colour === c} onClick={() => pickColour(c)} className={`press relative h-12 w-12 rounded-full border-2 transition-transform duration-[var(--dur-ui)] ${confirmed && colour === c ? "scale-105 border-white" : "border-line-strong"}`} style={{ background: SWATCH[c] ?? "#444" }}><span className="sr-only">{swatchLabel(c)}</span></button>
          ))}</div>
        </fieldset>

        <fieldset className="mt-7">
          <legend className="mb-3 flex w-full justify-between text-meta"><span className="font-medium text-white">Size</span><span className="text-silver">{size === "Not sure" ? "Not sure yet" : size || "Choose one"}</span></legend>
          <div className="flex flex-wrap gap-2">
            {guide.rows.map((r) => <button key={r.size} type="button" disabled={!r.available} aria-pressed={size === r.size} onClick={() => pickSize(r.size)} className={`${chip} ${size === r.size ? "border-white bg-white text-black" : r.available ? "border-line-strong text-white" : "border-line text-ash line-through"}`}>{r.size}</button>)}
            <button type="button" aria-pressed={size === "Not sure"} onClick={() => pickSize("Not sure")} className={`${chip} ${size === "Not sure" ? "border-white bg-white text-black" : "border-line-strong text-silver"}`}>Not sure yet</button>
          </div>
          <p className="mt-3 min-h-5 text-meta text-silver" aria-live="polite">
            {row && row.lengthCm !== null ? `${row.confirmed ? "" : "Provisional: "}garment length ${row.lengthCm} cm. Reference customer height ${formatFtIn(row.refHeightCm)} (${row.refHeightCm} cm).${row.confirmed ? "" : " Being confirmed with our supplier."}` : size && size !== "Not sure" ? "Garment measurements are being confirmed with our supplier." : size === "Not sure" ? "You can register your interest and we will help you choose once measurements are confirmed." : ""}
          </p>
        </fieldset>
        <SizeTools guide={guide} onUse={pickSize} />

        {offer.showPrices && offer.preorderPence && offer.standardPence && (
          <section aria-label="Ways to get yours" className="mt-8 border-t border-line pt-7">
            <dl className="grid gap-5">
              {offer.preorderOpen && <div><dt className="flex items-baseline justify-between gap-4 text-ui font-medium text-white"><span>Pre-order</span><span className="tabular">{money(offer.preorderPence)}</span></dt><dd className="mt-1 text-meta text-silver">Secure yours early. Save {money(offer.standardPence - offer.preorderPence)}.</dd></div>}
              {offer.registerPence ? <div><dt className="flex items-baseline justify-between gap-4 text-ui font-medium text-white"><span>Register interest</span><span>Free</span></dt><dd className="mt-1 text-meta text-silver">Not ready to order? Register today and unlock {moneyShort(offer.registerPence)} off when the collection launches.</dd></div> : null}
              <div><dt className="flex items-baseline justify-between gap-4 text-ui font-medium text-white"><span>Standard price</span><span className="tabular">{money(offer.standardPence)}</span></dt></div>
            </dl>
            <p className="mt-4 text-meta text-ash">Registration does not reserve stock or require payment.</p>
          </section>
        )}

        {/* Paid pre-order */}
        <div className="mt-8 border-t border-line pt-7">
          <h2 className="text-ui font-medium text-white">Pre-order</h2>
          {offer.preorderOpen ? (
            <>
              <div className="mt-3 flex items-baseline gap-3"><span className="tabular text-[1.5rem] font-medium text-white">{price}</span><span className="text-meta text-silver">per djellaba, paid in full now</span></div>
              {offer.showPrices && offer.standardPence && <p className="mt-1 text-meta text-ash">Standard price {money(offer.standardPence)}.</p>}
              <div className="mt-4 flex items-center gap-4"><span className="text-meta text-silver">Quantity</span>
                <div className="flex items-center rounded-full border border-line-strong"><button type="button" aria-label="Fewer" onClick={() => setQty(Math.max(1, qty - 1))} className="h-11 w-11 text-white">−</button><span className="tabular w-8 text-center text-ui text-white" aria-live="polite">{qty}</span><button type="button" aria-label="More" onClick={() => setQty(Math.min(offer.limit, qty + 1))} className="h-11 w-11 text-white">+</button></div></div>
              <button type="button" disabled={!canPreorder} onClick={preorder} className="press mt-5 inline-flex min-h-12 w-full items-center justify-center rounded-full bg-white px-8 text-ui font-medium text-black disabled:opacity-40">Secure your pre-order</button>
              {!canPreorder && <p className="mt-2 text-meta text-silver">{!confirmed ? "Choose a colour above." : !size || size === "Not sure" ? "Choose a size above." : "That size is not available to pre-order yet."}</p>}
              <ul className="mt-4 grid gap-1 text-meta text-silver"><li>This is a pre-order: payment is taken in full now and we will email you as soon as it ships.</li>{offer.delivery && <li>{offer.delivery}.</li>}<li>Delivery charges are shown before you pay. <a href="/pages/shipping" className="underline underline-offset-4">Delivery</a> and <a href="/pages/returns" className="underline underline-offset-4">cancellation and refunds</a>.</li></ul>
            </>
          ) : (
            <p className="mt-3 text-meta text-silver">Paid pre-orders open soon. Register below to be first to know. Registering is free and does not reserve a garment.</p>
          )}
        </div>

        <div className="mt-8 border-t border-line pt-7" id="join">
          <h2 className="text-ui font-medium text-white">{offer.preorderOpen ? "Not ready to order?" : "Get early access"}</h2>
          <p className="mt-2 text-meta text-silver">{offer.registerPence ? `Register today and unlock ${moneyShort(offer.registerPence)} off when the collection launches. ` : ""}Free to join. No payment required. Registering does not reserve stock.</p>
          <div className="mt-5"><WinterDropForm colours={colours} sizes={sizes} consentText={consentText} open={open} intentPrice={intentPrice} colour={colour} onColour={pickColour} colourConfirmed={confirmed} size={size} hideSize hideColour /></div>
        </div>
        <div className="mt-8 pb-24 md:pb-0">{privacy}<p className="mt-4 text-meta text-silver">Prefer fewer, occasional updates across all of Yaqeen? <a href="/community?source=winter" className="underline underline-offset-4">Join the Yaqeen community</a>. This is separate from your Winter registration.</p></div>
      </div>

      {/* Sticky purchase bar, mobile only */}
      <div className={`fixed inset-x-0 bottom-0 z-40 border-t border-line bg-black/95 px-4 py-3 backdrop-blur transition-transform duration-300 md:hidden ${barOn ? "translate-y-0" : "translate-y-full"}`} aria-hidden={!barOn}>
        <div className="mx-auto flex max-w-md items-center gap-3"><div className="min-w-0 grow text-meta text-silver"><p className="truncate text-white">{confirmed ? swatchLabel(colour) : "Choose a colour"} · {size === "Not sure" ? "Size not sure" : size || "size"}</p>{price && offer.preorderOpen && <p className="tabular">{price}</p>}</div>
          <button type="button" tabIndex={barOn ? 0 : -1} onClick={offer.preorderOpen && canPreorder ? preorder : offer.preorderOpen ? () => document.querySelector("fieldset")?.scrollIntoView({ behavior: "smooth" }) : toRegister} className="press inline-flex min-h-11 shrink-0 items-center rounded-full bg-white px-6 text-ui font-medium text-black">{offer.preorderOpen ? "Secure your pre-order" : "Get early access"}</button></div>
      </div>

      {zoom && (
        <div role="dialog" aria-modal="true" aria-label="Enlarged photograph" className="fixed inset-0 z-[100] flex items-center justify-center bg-black/95" onPointerDown={down} onPointerUp={up}>
          <div className="relative h-full w-full max-w-3xl touch-pan-y"><Image key={cur.src} src={cur.src} alt={cur.alt} fill sizes="100vw" className="animate-swap object-contain" draggable={false} /></div>
          <button type="button" autoFocus onClick={() => setZoom(false)} aria-label="Close" className="absolute right-4 top-4 flex h-12 w-12 items-center justify-center rounded-full border border-line-strong text-white">✕</button>
          <button type="button" onClick={() => go(-1)} aria-label="Previous photograph" className="absolute left-3 top-1/2 hidden h-12 w-12 -translate-y-1/2 rounded-full border border-line-strong text-white md:block">‹</button>
          <button type="button" onClick={() => go(1)} aria-label="Next photograph" className="absolute right-3 top-1/2 hidden h-12 w-12 -translate-y-1/2 rounded-full border border-line-strong text-white md:block">›</button>
          {concept && <span className="absolute bottom-4 left-1/2 -translate-x-1/2 text-fine text-silver">Concept imagery</span>}
        </div>
      )}
    </div>
  );
}

/** Size guide table and the "Find my size" tool. Runs entirely in the browser: height and measurements are never sent or stored. A suggestion, never a guarantee of fit. */
function SizeTools({ guide, onUse }: { guide: SizeGuide; onUse: (s: string) => void }) {
  const [unit, setUnit] = useState<"ft" | "cm">("ft"); const [ft, setFt] = useState(""); const [inch, setInch] = useState(""); const [cm, setCm] = useState(""); const [own, setOwn] = useState("");
  const confirmed = guide.rows.filter((r) => r.lengthCm !== null && r.refHeightCm !== null); const provisional = confirmed.some((r) => !r.confirmed);
  const h = unit === "cm" ? Number(cm) : ft ? ftInToCm(Number(ft), Number(inch || 0)) : NaN;
  const ok = Number.isFinite(h) && h >= 120 && h <= 230;
  const sug = ok ? suggestSize(h, guide, true) : null;
  const ownN = Number(own); const sugRow = sug ? guide.rows.find((r) => r.size === sug.size) : null;
  return (
    <div className="mt-4 grid gap-2">
      <details className="border-t border-line pt-3"><summary className="cursor-pointer text-meta font-medium text-white">Size guide</summary>
        <div className="mt-3 text-meta text-silver">
          <p>{guide.fitNote}</p>
          {provisional && <p className="mt-2 text-white">Provisional measurements. Lengths are our working draft and are being confirmed with the supplier; they may change before production.</p>}
          {confirmed.length ? (
            <div className="mt-3 overflow-x-auto"><table className="w-full text-meta"><thead><tr className="text-left text-silver"><th className="py-1 pr-3">Size</th><th className="pr-3">Reference height</th><th className="pr-3">Garment length</th>{confirmed.some((r) => r.chestCm) && <th className="pr-3">Chest</th>}{confirmed.some((r) => r.shoulderCm) && <th className="pr-3">Shoulder</th>}</tr></thead>
              <tbody>{confirmed.map((r) => <tr key={r.size} className="border-t border-line"><td className="py-1 pr-3 text-white">{r.size}</td><td className="pr-3">{formatFtIn(r.refHeightCm)} ({r.refHeightCm} cm)</td><td className="pr-3">{r.lengthCm} cm ({Math.round((r.lengthCm as number) / 2.54)} in)</td>{confirmed.some((x) => x.chestCm) && <td className="pr-3">{r.chestCm ? `${r.chestCm} cm` : ""}</td>}{confirmed.some((x) => x.shoulderCm) && <td className="pr-3">{r.shoulderCm ? `${r.shoulderCm} cm` : ""}</td>}</tr>)}</tbody></table></div>
          ) : <p className="mt-3">Our garment measurements are being confirmed with the supplier and will appear here. You can still register your usual size.</p>}
          <p className="mt-3">Chest and shoulder widths will be added as soon as they are confirmed. Height alone cannot guarantee fit.</p>
        </div>
      </details>
      <details className="border-t border-line pt-3"><summary className="cursor-pointer text-meta font-medium text-white">Find my size</summary>
        <div className="mt-3 grid gap-3 text-meta text-silver">
          <div className="flex gap-2"><button type="button" aria-pressed={unit === "ft"} onClick={() => setUnit("ft")} className={`${chip} min-h-9 ${unit === "ft" ? "border-white bg-white text-black" : "border-line-strong text-white"}`}>ft and in</button><button type="button" aria-pressed={unit === "cm"} onClick={() => setUnit("cm")} className={`${chip} min-h-9 ${unit === "cm" ? "border-white bg-white text-black" : "border-line-strong text-white"}`}>cm</button></div>
          {unit === "ft" ? <div className="grid grid-cols-2 gap-3"><input inputMode="numeric" aria-label="Feet" placeholder="Feet, e.g. 5" value={ft} onChange={(e) => setFt(e.target.value.replace(/\D/g, "").slice(0, 1))} className={input} /><input inputMode="numeric" aria-label="Inches" placeholder="Inches, e.g. 10" value={inch} onChange={(e) => setInch(e.target.value.replace(/\D/g, "").slice(0, 2))} className={input} /></div>
            : <input inputMode="numeric" aria-label="Height in centimetres" placeholder="Height in cm, e.g. 178" value={cm} onChange={(e) => setCm(e.target.value.replace(/\D/g, "").slice(0, 3))} className={input} />}
          <label className="grid gap-1">Optional: length of a thobe or djellaba you already like, in cm<input inputMode="numeric" aria-label="Existing garment length in centimetres" placeholder="e.g. 140" value={own} onChange={(e) => setOwn(e.target.value.replace(/\D/g, "").slice(0, 3))} className={input} /></label>
          <p className="text-fine text-ash">To measure it: lay the garment flat and measure from the highest point of the shoulder beside the collar straight down to the hem.</p>
          {ok && !sug && <p role="status">We cannot suggest a size for that height yet. Register your usual size and we will help you choose once they are confirmed.</p>}
          {sug && sugRow && <div role="status" className="border-t border-line pt-3"><p className="text-white">Suggested size: {sug.size} ({sugRow.lengthCm} cm long). {sug.note}</p>
            {Number.isFinite(ownN) && ownN >= 60 && sugRow.lengthCm !== null && <p className="mt-1">This is {lengthComparison(sugRow.lengthCm, ownN)}.</p>}
            <p className="mt-1 text-fine text-ash">{sug.provisional ? "Based on provisional measurements. " : ""}Based on length only. It is a suggestion, not a guarantee of fit; chest and shoulder widths matter too. Nothing you enter here is saved.</p>
            <button type="button" onClick={() => onUse(sug.size)} className={`${chip} mt-2 border-line-strong text-white`}>Use {sug.size}</button></div>}
        </div>
      </details>
    </div>
  );
}
