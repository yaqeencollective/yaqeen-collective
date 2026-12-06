"use client";

import { useState } from "react";
import { BusyLabel } from "./ui/spinner";
import { btn } from "./ui/button";
import { IconCheck } from "./ui/icons";
import { track } from "./analytics";

export type WaitlistProduct = { handle: string; title: string; colours: string[]; sizes: string[] };
/** Gift mode sends the selection; the server re-resolves every line, so nothing here is trusted. */
export type WaitlistGift = { boxId: string; presetKey?: string | null; items: { variantId: string; quantity: number }[]; message: string };

type Props = {
  consentText: string;
  source: "winter" | "gifts" | "product" | "ramadan";
  product?: WaitlistProduct;
  gift?: WaitlistGift;
  /** Gift mode: block submit until the box is valid (the builder passes its own reason). */
  blockedReason?: string;
  cta?: string;
};

const pill = "press inline-flex min-h-11 min-w-[3.25rem] items-center justify-center rounded-full border px-4 text-meta font-medium transition-colors duration-[var(--dur-ui)] ease-[var(--ease-out)]";

/**
 * Early-access registration. No payment, no reservation. The honeypot is `website`; marketing consent is its own optional tick.
 * The success message never claims an email was sent: only that the interest is recorded.
 */
export function WaitlistForm({ consentText, source, product, gift, blockedReason, cta = "Get early access" }: Props) {
  const [colour, setColour] = useState<string>("");
  const [size, setSize] = useState<string>("");
  const [st, setSt] = useState<{ s: "idle" | "loading" | "done" | "error"; msg: string }>({ s: "idle", msg: "" });

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (blockedReason) { setSt({ s: "error", msg: blockedReason }); return; }
    const f = new FormData(e.currentTarget);
    setSt({ s: "loading", msg: "" });
    try {
      const res = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: f.get("email"), consent: f.get("consent") === "on", website: f.get("website"), source,
          ...(product ? { productHandle: product.handle, colour: colour || undefined, size: size || undefined } : {}),
          ...(gift ? { gift } : {}),
        }),
      });
      const d = (await res.json().catch(() => ({}))) as { error?: string };
      if (res.ok) { setSt({ s: "done", msg: "" }); track("waitlist_join", { handle: product?.handle ?? "gift-box" }); }
      else setSt({ s: "error", msg: d.error ?? "Something went wrong. Please try again." });
    } catch { setSt({ s: "error", msg: "Connection problem. Please try again." }); }
  }

  if (st.s === "done")
    return (
      <div role="status" className="animate-swap flex items-start gap-3 text-row text-white">
        <IconCheck size={20} className="mt-1 shrink-0 text-gold" />
        <p>You are on the early access list{product ? ` for ${product.title}` : ""}. No payment has been taken.</p>
      </div>
    );

  return (
    <form onSubmit={submit} className="grid gap-6" noValidate={false}>
      {product && product.colours.length > 0 && (
        <fieldset>
          <legend className="mb-3 flex w-full justify-between text-meta"><span className="font-medium text-white">Colour</span><span className="text-silver">{colour || "Any"}</span></legend>
          <div className="flex flex-wrap gap-2">
            {product.colours.map((c) => (
              <button key={c} type="button" aria-pressed={colour === c} onClick={() => setColour(colour === c ? "" : c)} className={`${pill} ${colour === c ? "border-white bg-white text-black" : "border-line-strong text-white [@media(hover:hover)]:hover:border-white"}`}>{c}</button>
            ))}
          </div>
        </fieldset>
      )}
      {product && product.sizes.length > 0 && (
        <fieldset>
          <legend className="mb-3 flex w-full justify-between text-meta"><span className="font-medium text-white">Size</span><span className="text-silver">{size || "Any"}</span></legend>
          <div className="flex flex-wrap gap-2">
            {product.sizes.map((s) => (
              <button key={s} type="button" aria-pressed={size === s} onClick={() => setSize(size === s ? "" : s)} className={`${pill} ${size === s ? "border-white bg-white text-black" : "border-line-strong text-white [@media(hover:hover)]:hover:border-white"}`}>{s}</button>
            ))}
          </div>
        </fieldset>
      )}
      <label className="grid gap-2 text-meta text-silver">Email address
        <input name="email" type="email" required autoComplete="email" maxLength={254} className="h-12 w-full min-w-0 rounded-full border border-line-strong bg-transparent px-5 text-[16px] text-white focus:border-white" />
      </label>
      <input name="website" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] h-0 w-0 opacity-0" />
      <label className="flex min-h-11 cursor-pointer items-start gap-3 text-meta leading-snug text-silver">
        <input type="checkbox" name="consent" className="mt-0.5 shrink-0" />
        <span>Optional: {consentText}</span>
      </label>
      <div>
        <button type="submit" disabled={st.s === "loading"} className={btn("primary", "lg", "w-full")}><BusyLabel busy={st.s === "loading"} idle={cta} working="Saving…" /></button>
        <p className="mt-3 text-meta text-ash">No payment is taken. Nothing is reserved.</p>
        <p role="alert" className={`mt-2 text-meta ${st.s === "error" ? "text-white" : "sr-only"}`}>{st.msg}</p>
      </div>
    </form>
  );
}
