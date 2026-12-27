"use client";

import { useEffect, useState } from "react";
import { BusyLabel } from "./ui/spinner";
import { btn } from "./ui/button";
import { IconCheck } from "./ui/icons";
import { track } from "./analytics";

const pill = "press inline-flex min-h-11 min-w-[3.25rem] items-center justify-center rounded-full border px-4 text-meta font-medium transition-colors duration-[var(--dur-ui)] ease-[var(--ease-out)]";
const input = "h-12 w-full min-w-0 rounded-full border border-line-strong bg-transparent px-5 text-[16px] text-white focus:border-white";

/** Reads UTM tags and a referral code once, only into this form's own submission (not stored in the browser). */
function useTags() {
  const [t, setT] = useState<{ utm: Record<string, string>; ref: string | null }>({ utm: {}, ref: null });
  useEffect(() => {
    const q = new URLSearchParams(location.search); const utm: Record<string, string> = {};
    for (const k of ["source", "medium", "campaign", "content", "term"]) { const v = q.get(`utm_${k}`); if (v) utm[k] = v; }
    setT({ utm, ref: q.get("ref") }); // eslint-disable-line react-hooks/set-state-in-effect
  }, []);
  return t;
}

/**
 * Winter Drop registration. Free, non-binding, no payment, no stock reserved. The honeypot is `website`. Marketing consent is its own
 * optional, unticked box and is never required. The confirmation never claims an email was sent (none is).
 */
export function WinterDropForm({ colours, sizes, consentText, open, intentPrice = null, colour: colourProp, onColour, hideColour = false }: { colours: string[]; sizes: string[]; consentText: string; open: boolean; intentPrice?: string | null; colour?: string; onColour?: (c: string) => void; hideColour?: boolean }) {
  const [token] = useState(() => Array.from(crypto.getRandomValues(new Uint8Array(16)), (x) => ("0" + x.toString(16)).slice(-2)).join(""));
  const [intent, setIntent] = useState<"" | "definite" | "maybe" | "wait" | "error">("");
  const [colourOwn, setColourOwn] = useState(""); const colour = colourProp ?? colourOwn; const setColour = (c: string) => { setColourOwn(c); onColour?.(c); }; const [colour2, setColour2] = useState(""); const [size, setSize] = useState(""); const [unit, setUnit] = useState<"cm" | "ft">("cm");
  const [st, setSt] = useState<{ s: "idle" | "loading" | "done" | "error"; msg: string }>({ s: "idle", msg: "" });
  const tags = useTags();

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!colour) { setSt({ s: "error", msg: "Please choose a colour." }); return; }
    if (!size) { setSt({ s: "error", msg: "Please choose your usual size." }); return; }
    const f = new FormData(e.currentTarget); setSt({ s: "loading", msg: "" });
    try {
      const res = await fetch("/api/winter-drop", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({
        campaign: "winter-drop", firstName: f.get("firstName"), email: f.get("email"), colour, secondColour: colour2 || undefined, size,
        ...(unit === "cm" ? { heightCm: f.get("heightCm") } : { heightFt: f.get("heightFt"), heightIn: f.get("heightIn") || 0 }),
        intentToken: token, consent: f.get("consent") === "on", website: f.get("website"), source: ["instagram", "tiktok", "whatsapp"].includes(String(tags.utm.source)) ? String(tags.utm.source) : tags.ref ? "referral" : "winter-drop", utm: tags.utm, ref: tags.ref,
      }) });
      const d = (await res.json().catch(() => ({}))) as { error?: string };
      if (res.ok) { setSt({ s: "done", msg: "" }); track("waitlist_join", { handle: "winter-drop" }); } else setSt({ s: "error", msg: d.error ?? "Something went wrong. Please try again." });
    } catch { setSt({ s: "error", msg: "Connection problem. Please try again." }); }
  }

  if (!open) return (
    <div role="status" className="text-row text-silver">
      <p className="text-white">Registration opens soon.</p>
      <p className="mt-3 text-ui">Until then, email <a className="underline underline-offset-4" href="mailto:support@yaqeencollective.com">support@yaqeencollective.com</a> and we will note your interest by hand.</p>
    </div>
  );
  async function answer(v: "definite" | "maybe" | "wait") {
    setIntent(v);
    try { const r = await fetch("/api/winter-drop/intent", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, intent: v }) }); if (!r.ok) setIntent("error"); } catch { setIntent("error"); }
  }
  if (st.s === "done") return (
    <div role="status" className="animate-swap grid gap-8 text-row text-white">
      <div className="flex items-start gap-3"><IconCheck size={20} className="mt-1 shrink-0 text-gold" /><p>You are on the waiting list. Registering is free and commits you to nothing. We will email you if early access opens.</p></div>
      {intentPrice && (
        <div className="border-t border-line pt-8">
          {intent === "definite" || intent === "maybe" || intent === "wait" ? <p className="text-ui text-silver">Thank you, noted. Nothing has been charged and nothing is reserved. This only helps us decide how much to make.</p> : (
            <>
              <p className="font-medium">Would you be interested in securing yours for {intentPrice} before general release?</p>
              <p className="mt-2 text-meta text-ash">Optional. No payment is taken now.</p>
              <div className="mt-4 grid gap-2">{([["definite", "Yes, definitely"], ["maybe", "Maybe"], ["wait", "I'd prefer to wait"]] as const).map(([k, label]) => <button key={k} type="button" onClick={() => void answer(k)} className={`${pill} justify-center border-line-strong text-white`}>{label}</button>)}</div>
              {intent === "error" && <p role="alert" className="mt-3 text-meta text-white">That did not save. You can ignore this question; you are still on the list.</p>}
            </>
          )}
        </div>
      )}
    </div>
  );
  return (
    <form onSubmit={submit} className="grid gap-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="grid gap-2 text-meta text-silver">First name<input name="firstName" required autoComplete="given-name" maxLength={40} className={input} /></label>
        <label className="grid gap-2 text-meta text-silver">Email address<input name="email" type="email" required autoComplete="email" maxLength={254} className={input} /></label>
      </div>
      {!hideColour && (<fieldset>
        <legend className="mb-3 flex w-full justify-between text-meta"><span className="font-medium text-white">Colour</span><span className="text-silver">{colour || "Choose one"}</span></legend>
        <div className="flex flex-wrap gap-2">{colours.map((c) => <button key={c} type="button" aria-pressed={colour === c} onClick={() => setColour(c)} className={`${pill} ${colour === c ? "border-white bg-white text-black" : "border-line-strong text-white [@media(hover:hover)]:hover:border-white"}`}>{c}</button>)}</div>
      </fieldset>)}
      <fieldset>
        <legend className="mb-3 flex w-full justify-between text-meta"><span className="font-medium text-white">Second colour (optional)</span><span className="text-silver">{colour2 || "None"}</span></legend>
        <div className="flex flex-wrap gap-2">{colours.filter((c) => c !== colour).map((c) => <button key={c} type="button" aria-pressed={colour2 === c} onClick={() => setColour2(colour2 === c ? "" : c)} className={`${pill} ${colour2 === c ? "border-white bg-white text-black" : "border-line-strong text-white [@media(hover:hover)]:hover:border-white"}`}>{c}</button>)}</div>
      </fieldset>
      <fieldset>
        <legend className="mb-3 flex w-full justify-between text-meta"><span className="font-medium text-white">Your usual size</span><span className="text-silver">{size || "Choose one"}</span></legend>
        <div className="flex flex-wrap gap-2">{sizes.map((s) => <button key={s} type="button" aria-pressed={size === s} onClick={() => setSize(s)} className={`${pill} ${size === s ? "border-white bg-white text-black" : "border-line-strong text-white [@media(hover:hover)]:hover:border-white"}`}>{s}</button>)}</div>
      </fieldset>
      <fieldset>
        <legend className="mb-3 flex w-full items-center justify-between text-meta"><span className="font-medium text-white">Height</span>
          <span className="flex gap-2"><button type="button" aria-pressed={unit === "cm"} onClick={() => setUnit("cm")} className={`${pill} min-h-9 ${unit === "cm" ? "border-white bg-white text-black" : "border-line-strong text-white"}`}>cm</button><button type="button" aria-pressed={unit === "ft"} onClick={() => setUnit("ft")} className={`${pill} min-h-9 ${unit === "ft" ? "border-white bg-white text-black" : "border-line-strong text-white"}`}>ft and in</button></span></legend>
        {unit === "cm" ? <input name="heightCm" inputMode="numeric" required aria-label="Height in centimetres" placeholder="e.g. 178" className={input} /> :
          <div className="grid grid-cols-2 gap-3"><input name="heightFt" inputMode="numeric" required aria-label="Feet" placeholder="Feet, e.g. 5" className={input} /><input name="heightIn" inputMode="numeric" aria-label="Inches" placeholder="Inches, e.g. 10" className={input} /></div>}
      </fieldset>
      <input name="website" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] h-0 w-0 opacity-0" />
      <label className="flex min-h-11 cursor-pointer items-start gap-3 text-meta leading-snug text-silver"><input type="checkbox" name="consent" className="mt-0.5 shrink-0" /><span>{consentText} <span className="text-ash">(optional)</span></span></label>
      <div>
        <button type="submit" disabled={st.s === "loading"} className={btn("primary", "lg", "w-full")}><BusyLabel busy={st.s === "loading"} idle="Join the waiting list" working="Saving…" /></button>
        <p className="mt-3 text-meta text-ash">Free to register. No obligation to purchase. No payment is taken and no stock is reserved.</p>
        <p role="alert" className={`mt-2 text-meta ${st.s === "error" ? "text-white" : "sr-only"}`}>{st.msg}</p>
      </div>
    </form>
  );
}
