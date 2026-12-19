"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useBag } from "@/context/bag-context";
import { formatMoney } from "@/lib/format";
import { colourHex } from "@/lib/colours";
import { bundleKey, type BagBundle } from "@/lib/gifts/bag";
import { colourOf, evaluateSelection, pieceLabel, smallestFittingBox } from "@/lib/gifts/engine";
import type { GiftConfig, SelectionItem } from "@/lib/gifts/types";
import type { Product, ProductVariant } from "@/lib/commerce/types";
import { variantAvailability } from "@/lib/availability";
import { btn } from "./ui/button";
import { IconCheck, IconMinus, IconPlus } from "./ui/icons";
import { SmartImage } from "./ui/smart-image";
import { WaitlistForm } from "./waitlist-form";

export type BuilderPreset = { key: string; title: string; blurb?: string; status: "live" | "coming_soon"; items: SelectionItem[]; boxId: string; unresolved: string[] };
export type BuilderInitial = { boxId: string; items: SelectionItem[]; message: string; presetKey: string | null };

const pence = (n: number) => formatMoney({ amount: (n / 100).toFixed(2), currencyCode: "GBP" });
const isDefault = (t: string) => t === "Default" || t === "Default Title";
const pill = "press inline-flex min-h-11 min-w-[3rem] items-center justify-center rounded-full border px-4 text-meta font-medium transition-colors duration-[var(--dur-ui)] ease-[var(--ease-out)]";
const on = "border-white bg-white text-black";
const off = "border-line-strong text-white [@media(hover:hover)]:hover:border-white";

/**
 * Build-your-own gift box. Pure client over the same engine the server uses (`evaluateSelection`): what is shown here is what
 * checkout would enforce. The browser never supplies prices; the bag line is display only and the server re-prices it.
 * Nothing can be paid for unless the owner has switched gift boxes on AND every chosen piece is genuinely available;
 * otherwise the final step is early access (waiting list), never a purchase.
 */
export function GiftBuilder({ config, products, presets, initial, consentText }: { config: GiftConfig; products: Product[]; presets: BuilderPreset[]; initial: BuilderInitial; consentText: string }) {
  const { dispatch } = useBag();
  const [boxId, setBoxId] = useState(initial.boxId);
  const [items, setItems] = useState<SelectionItem[]>(initial.items);
  const [message, setMessage] = useState(initial.message);
  const [presetKey, setPresetKey] = useState<string | null>(initial.presetKey);
  const [added, setAdded] = useState(false);
  const [barHidden, setBarHidden] = useState(false);
  const summary = useRef<HTMLDivElement>(null);

  const ev = useMemo(() => evaluateSelection({ boxId, items, message }, products, config), [boxId, items, message, products, config]);
  const byVariant = useMemo(() => new Map(products.flatMap((p) => p.variants.map((v) => [v.id, { p, v }] as const))), [products]);
  const lineOf = (p: Product) => items.find((i) => p.variants.some((v) => v.id === i.variantId));
  const catTotal = (cat: string) => items.reduce((n, i) => (byVariant.get(i.variantId)?.p.giftCategory === cat ? n + i.quantity : n), 0);

  useEffect(() => {
    const el = summary.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => setBarHidden(e.isIntersecting), { threshold: 0.15 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const touch = () => setPresetKey(null);

  function choose(p: Product, v?: ProductVariant) {
    const rule = config.categories.find((c) => c.category === p.giftCategory);
    if (!rule) return;
    const variant = v ?? p.variants.find((x) => variantAvailability(p, x).canPurchase) ?? p.variants[0];
    touch();
    setItems((cur) => {
      const same = cur.filter((i) => byVariant.get(i.variantId)?.p.handle === p.handle);
      if (same.length) return cur.map((i) => (byVariant.get(i.variantId)?.p.handle === p.handle ? { variantId: variant.id, quantity: i.quantity } : i));
      const others = cur.filter((i) => byVariant.get(i.variantId)?.p.giftCategory === p.giftCategory);
      if (rule.max === 1) return [...cur.filter((i) => !others.includes(i)), { variantId: variant.id, quantity: 1 }];
      return others.reduce((n, i) => n + i.quantity, 0) >= rule.max ? cur : [...cur, { variantId: variant.id, quantity: 1 }];
    });
  }
  const remove = (p: Product) => { touch(); setItems((cur) => cur.filter((i) => byVariant.get(i.variantId)?.p.handle !== p.handle)); };
  const setQty = (p: Product, q: number) => { touch(); setItems((cur) => cur.map((i) => (byVariant.get(i.variantId)?.p.handle === p.handle ? { ...i, quantity: Math.max(1, q) } : i))); };

  function applyPreset(key: string) {
    const pr = presets.find((x) => x.key === key);
    if (!pr || pr.status !== "live") return;
    setBoxId(pr.boxId); setItems(pr.items); setPresetKey(key);
  }

  function addToBag() {
    if (!ev.canAddToBag || !ev.box) return;
    const bundle: BagBundle = {
      boxId: ev.box.id, boxTitle: ev.box.title, presetKey,
      items: ev.lines.map((l) => ({ variantId: l.variantId, productHandle: l.productHandle, title: l.title, variantTitle: l.variantTitle, quantity: l.quantity })),
      message: ev.message,
    };
    dispatch({
      type: "ADD",
      item: {
        variantId: bundleKey(bundle), productHandle: "gift-box", productTitle: `Gift box: ${ev.box.title}`,
        variantTitle: bundle.items.map((c) => `${c.quantity} x ${c.title}`).join(", "),
        price: { amount: (ev.pricing.totalPence / 100).toFixed(2), currencyCode: "GBP" },
        image: ev.lines[0]?.image ? { url: ev.lines[0].image, alt: ev.box.title } : undefined,
        bundle,
      },
    });
    setAdded(true);
    setTimeout(() => setAdded(false), 2200);
  }

  const box = ev.box;
  const upgrade = !ev.capacity.fits ? smallestFittingBox(config, ev.capacity.used, ev.lines.reduce((n, l) => n + l.quantity, 0)) : undefined;
  const pct = box ? Math.min(100, Math.round((ev.capacity.used / box.capacityUnits) * 100)) : 0;
  const why = !config.purchasingEnabled || !box?.purchasable
    ? "Gift boxes are not on sale yet."
    : ev.blockers.length ? `Not available yet: ${ev.blockers.map((b) => `${b.title} (${b.reason.toLowerCase()})`).join(", ")}.` : "";

  return (
    <div className="grid gap-14 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:gap-20">
      <div className="min-w-0 space-y-16">
        {/* 1. Presets */}
        {presets.length > 0 && (
          <section aria-labelledby="gb-presets">
            <h2 id="gb-presets" className="t-sub">Start from a curated box</h2>
            <p className="mt-2 text-meta text-silver">Or build your own below. You can change anything.</p>
            <div className="mt-5 flex flex-wrap gap-2">
              {presets.map((pr) => (
                <button key={pr.key} type="button" disabled={pr.status !== "live"} aria-pressed={presetKey === pr.key} onClick={() => applyPreset(pr.key)} className={`${pill} ${presetKey === pr.key ? on : off} disabled:opacity-40`}>
                  {pr.title}{pr.status !== "live" && <span className="ml-2 text-ash">Planned</span>}
                </button>
              ))}
            </div>
            {presetKey && presets.find((p) => p.key === presetKey)?.unresolved.length ? <p className="mt-3 text-meta text-ash">Some pieces of this box are not in the catalogue yet and were left out.</p> : null}
          </section>
        )}

        {/* 2. Box */}
        <section aria-labelledby="gb-box">
          <h2 id="gb-box" className="t-sub">Choose your box</h2>
          <div role="radiogroup" aria-labelledby="gb-box" className="mt-5 grid gap-3 sm:grid-cols-3">
            {config.boxes.map((b) => (
              <button key={b.id} type="button" role="radio" aria-checked={boxId === b.id} onClick={() => { setBoxId(b.id); touch(); }} className={`press rounded-lg border p-4 text-left transition-colors duration-[var(--dur-ui)] ${boxId === b.id ? "border-white bg-white/[0.06]" : "border-line-strong [@media(hover:hover)]:hover:border-white/60"}`}>
                <span className="block text-ui font-medium text-white">{b.title}</span>
                <span className="mt-1 block text-meta text-silver">{b.blurb}</span>
                <span className="mt-3 block text-fine text-ash">Holds up to {b.maxItems ?? "several"} pieces</span>
              </button>
            ))}
          </div>
        </section>

        {/* 3. Pieces */}
        <section aria-labelledby="gb-pieces">
          <h2 id="gb-pieces" className="t-sub">Choose what goes inside</h2>
          <div className="mt-6 divide-y divide-line border-y border-line">
            {config.categories.map((cat) => {
              const list = products.filter((p) => p.giftCategory === cat.category);
              if (!list.length) return (
                <div key={cat.category} className="flex items-center justify-between py-5 text-meta"><span className="font-medium text-ash">{cat.label}</span><span className="text-ash">{cat.futureNote ?? "Coming later"}</span></div>
              );
              return (
                <fieldset key={cat.category} className="py-6">
                  <legend className="mb-4 flex w-full items-baseline justify-between text-meta">
                    <span className="font-medium text-white">{cat.label}</span>
                    <span className="text-ash">{catTotal(cat.category)} of {cat.max}</span>
                  </legend>
                  <ul className="space-y-3">
                    {list.map((p) => {
                      const line = lineOf(p);
                      const sel = line ? byVariant.get(line.variantId)!.v : undefined;
                      const a = variantAvailability(p, sel ?? p.variants[0]);
                      const shown = sel ?? p.variants[0];
                      const lo = p.provisionalPrice;
                      const price = lo ? (lo.min.amount === lo.max.amount ? formatMoney(lo.min) : `${formatMoney(lo.min)} to ${formatMoney(lo.max)}`) : formatMoney(shown.price);
                      const colour = colourOf(p, shown);
                      const hex = colourHex(colour);
                      const multi = p.options.filter((o) => o.values.length > 1);
                      const roomLeft = cat.max === 1 || catTotal(cat.category) < cat.max || Boolean(line);
                      return (
                        <li key={p.handle} className={`rounded-lg border ${line ? "border-white" : "border-line"} transition-colors duration-[var(--dur-ui)]`}>
                          <div className="flex items-center gap-4 p-3">
                            <span className="relative h-16 w-16 shrink-0 overflow-hidden rounded bg-obsidian" style={!p.images[0] && hex ? { background: hex } : undefined} aria-hidden>
                              {p.images[0] && <SmartImage src={p.images[0].url} alt="" fill sizes="64px" className="object-cover" />}
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-ui font-medium text-white">{pieceLabel(p, shown)}</p>
                              <p className="text-meta text-silver">{price}{p.provisionalPrice ? " provisional" : ""} <span className="text-ash">· {a.label}</span></p>
                            </div>
                            {line ? (
                              <button type="button" onClick={() => remove(p)} className={`${pill} ${on}`} aria-label={`Added ${pieceLabel(p, shown)}. Remove`}><IconCheck size={16} className="mr-1.5" />Added</button>
                            ) : (
                              <button type="button" disabled={!roomLeft} onClick={() => choose(p)} className={`${pill} ${off} disabled:opacity-40`} aria-label={`Add ${pieceLabel(p, shown)}`}>Add</button>
                            )}
                          </div>
                          {line && (
                            <div className="space-y-4 border-t border-line p-3 pt-4">
                              {multi.map((o) => (
                                <div key={o.name}>
                                  <p className="mb-2 text-meta text-silver">{o.name}: <span className="text-white">{sel?.selectedOptions[o.name]}</span></p>
                                  <div className="flex flex-wrap gap-2">
                                    {o.values.map((val) => {
                                      const wanted = { ...(sel?.selectedOptions ?? {}), [o.name]: val };
                                      const match = p.variants.find((v) => Object.entries(wanted).every(([k, x]) => v.selectedOptions[k] === x));
                                      const active = sel?.selectedOptions[o.name] === val;
                                      return <button key={val} type="button" aria-pressed={active} disabled={!match} onClick={() => match && choose(p, match)} className={`${pill} ${active ? on : off} disabled:opacity-30`}>{val}</button>;
                                    })}
                                  </div>
                                </div>
                              ))}
                              {cat.max > 1 && (
                                <div className="flex items-center gap-1">
                                  <button type="button" onClick={() => setQty(p, line.quantity - 1)} disabled={line.quantity <= 1} aria-label={`Fewer ${p.title}`} className="press flex h-11 w-11 items-center justify-center text-silver hover:text-white disabled:opacity-30"><IconMinus size={15} /></button>
                                  <span className="tabular w-6 text-center text-meta font-medium text-white" aria-live="polite">{line.quantity}</span>
                                  <button type="button" onClick={() => setQty(p, line.quantity + 1)} disabled={catTotal(cat.category) >= cat.max} aria-label={`More ${p.title}`} className="press flex h-11 w-11 items-center justify-center text-silver hover:text-white disabled:opacity-30"><IconPlus size={15} /></button>
                                </div>
                              )}
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </fieldset>
              );
            })}
          </div>
        </section>

        {/* 4. Message */}
        <section aria-labelledby="gb-msg">
          <h2 id="gb-msg" className="t-sub">Add a personal message</h2>
          <label className="mt-5 block text-meta text-silver" htmlFor="gb-message">Printed on a card inside the box. Optional.</label>
          <textarea id="gb-message" value={message} onChange={(e) => { setMessage(e.target.value); touch(); }} maxLength={config.messageMax} rows={4} className="mt-3 w-full rounded-lg border border-line-strong bg-transparent p-4 text-[16px] text-white focus:border-white" />
          <p className="mt-2 text-right text-fine text-ash tabular">{message.length} / {config.messageMax}</p>
        </section>
      </div>

      {/* Summary (sticky on desktop) */}
      <aside ref={summary} id="gb-summary" aria-label="Your gift box" className="lg:sticky lg:top-[calc(var(--bar-h)+1.5rem)] lg:self-start">
        <div className="border-t border-line pt-8 lg:rounded-lg lg:border lg:p-7">
          <h2 className="t-sub">Your gift box</h2>
          <p className="mt-1 text-meta text-silver">{box?.title ?? "No box chosen"}</p>

          {/* Preview: one tile per piece, photograph when there is one, otherwise the colourway as a plain swatch */}
          <ul className="mt-6 grid grid-cols-3 gap-2" aria-label="Contents preview">
            {ev.lines.length === 0 && <li className="col-span-3 rounded bg-obsidian py-10 text-center text-meta text-ash">Nothing added yet</li>}
            {ev.lines.map((l) => {
              const pv = byVariant.get(l.variantId)!;
              const hex = colourHex(colourOf(pv.p, pv.v));
              return (
                <li key={l.variantId} className="relative aspect-square overflow-hidden rounded bg-obsidian" style={!l.image && hex ? { background: hex } : undefined}>
                  {l.image && <SmartImage src={l.image} alt="" fill sizes="120px" className="object-cover" />}
                  <span className="absolute inset-x-0 bottom-0 truncate bg-black/60 px-2 py-1 text-fine text-white">{l.quantity > 1 ? `${l.quantity} x ` : ""}{l.title}</span>
                </li>
              );
            })}
          </ul>
          {ev.message && <p className="mt-4 rounded bg-white/[0.05] p-3 text-meta text-white/80 [overflow-wrap:anywhere]">&ldquo;{ev.message}&rdquo;</p>}

          {/* Capacity */}
          {box && (
            <div className="mt-6">
              <div className="flex justify-between text-fine text-silver"><span>Box space</span><span className="tabular">{ev.capacity.used} of {ev.capacity.max}</span></div>
              <div className="mt-2 h-1 overflow-hidden rounded-full bg-white/10" role="presentation"><div className={`h-full rounded-full ${ev.capacity.fits ? "bg-white/70" : "bg-white"}`} style={{ width: `${pct}%` }} /></div>
              {!box.measured && <p className="mt-2 text-fine text-ash">Box sizes are provisional until real samples are measured.</p>}
              {upgrade && upgrade.id !== box.id && <button type="button" onClick={() => setBoxId(upgrade.id)} className="mt-2 text-meta text-white underline underline-offset-4">Switch to the {upgrade.title}</button>}
            </div>
          )}

          {/* Totals */}
          <dl className="mt-6 space-y-2 border-t border-line pt-5 text-meta">
            {ev.lines.map((l) => <div key={l.variantId} className="flex justify-between gap-4"><dt className="min-w-0 truncate text-silver">{l.quantity} x {l.title}{!isDefault(l.variantTitle) ? `, ${l.variantTitle}` : ""}</dt><dd className="tabular text-white">{pence(l.unitPence * l.quantity)}</dd></div>)}
            {ev.pricing.boxPence > 0 && <div className="flex justify-between"><dt className="text-silver">Gift box</dt><dd className="tabular text-white">{pence(ev.pricing.boxPence)}</dd></div>}
            {ev.pricing.savingPence > 0 && <div className="flex justify-between"><dt className="text-silver">Bundle saving ({ev.pricing.discountPercent}%)</dt><dd className="tabular text-white">&minus;{pence(ev.pricing.savingPence)}</dd></div>}
            <div className="flex justify-between border-t border-line pt-3 text-ui font-medium"><dt className="text-white">Total{ev.pricing.provisional ? " (provisional)" : ""}</dt><dd className="tabular text-white" aria-live="polite">{pence(ev.pricing.totalPence)}</dd></div>
          </dl>
          {ev.pricing.provisional && <p className="mt-2 text-fine text-ash">Includes pieces that are not yet sourced. Final prices are confirmed before anything can be bought.</p>}

          {/* Errors */}
          {!ev.valid && ev.lines.length > 0 && <ul role="status" className="mt-5 space-y-1 text-meta text-white">{ev.errors.map((e) => <li key={e}>{e}</li>)}</ul>}

          {/* Action */}
          <div className="mt-7">
            {ev.canAddToBag ? (
              <button type="button" onClick={addToBag} className={btn("primary", "lg", "w-full")}><span key={String(added)} className="animate-swap inline-flex items-center gap-2">{added && <IconCheck size={18} />}{added ? "Added" : "Add gift box to bag"}</span></button>
            ) : ev.valid ? (
              <div>
                <h3 className="text-ui font-medium text-white">Get early access</h3>
                <p className="mt-1 mb-5 text-meta text-silver">{why} We will tell you first, with this selection saved.</p>
                <WaitlistForm consentText={consentText} source="gifts" gift={{ boxId, presetKey, items, message }} cta="Get early access to this box" />
              </div>
            ) : (
              <button type="button" disabled className={btn("primary", "lg", "w-full")}>Choose your pieces</button>
            )}
          </div>
        </div>
      </aside>

      {/* Phone: pinned total, until the summary itself is on screen */}
      <div aria-hidden={barHidden} className={`fixed inset-x-0 bottom-0 z-30 border-t border-line bg-black/90 backdrop-blur-xl transition-transform duration-[var(--dur-panel)] ease-[var(--ease-out)] lg:hidden ${barHidden ? "pointer-events-none translate-y-full" : "translate-y-0"}`}>
        <div className="safe-bottom flex items-center gap-4 px-[var(--pad)] py-3">
          <div className="min-w-0 flex-1"><p className="tabular text-[16px] font-medium leading-tight text-white">{pence(ev.pricing.totalPence)}</p><p className="truncate text-meta text-silver">{ev.lines.length ? `${ev.lines.reduce((n, l) => n + l.quantity, 0)} pieces${ev.pricing.provisional ? ", provisional" : ""}` : "Your gift box"}</p></div>
          <a href="#gb-summary" tabIndex={barHidden ? -1 : 0} className={btn("primary", "md", "px-7")}>Review</a>
        </div>
      </div>
    </div>
  );
}
