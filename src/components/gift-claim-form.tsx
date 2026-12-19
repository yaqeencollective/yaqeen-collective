"use client";

import { BusyLabel } from "./ui/spinner";
import { useState } from "react";
import Image from "next/image";
import { btn } from "./ui/button";
import { IconCheck } from "./ui/icons";

export type GiftChoice = { handle: string; title: string; image?: string; variants: { id: string; title: string }[] };
const field = "h-12 w-full min-w-0 rounded-full border border-line-strong bg-transparent px-5 text-[16px] text-white focus:border-white";

export function GiftClaimForm({ token, choices }: { token: string; choices: GiftChoice[] }) {
  const [handle, setHandle] = useState(choices[0]?.handle ?? "");
  const [st, setSt] = useState<{ s: "idle" | "loading" | "done" | "error"; msg: string }>({ s: "idle", msg: "" });
  const current = choices.find((c) => c.handle === handle);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setSt({ s: "loading", msg: "" });
    try {
      const res = await fetch("/api/gift/claim", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token, handle, variantId: f.get("variantId"), message: f.get("message"),
          address: { name: f.get("name"), line1: f.get("line1"), line2: f.get("line2"), city: f.get("city"), postcode: f.get("postcode"), country: f.get("country"), phone: f.get("phone") },
        }),
      });
      const d = (await res.json().catch(() => ({}))) as { error?: string };
      setSt(res.ok ? { s: "done", msg: "" } : { s: "error", msg: d.error ?? "Something went wrong. Please try again." });
    } catch { setSt({ s: "error", msg: "Connection problem. Please try again." }); }
  }

  if (st.s === "done")
    return <p role="status" className="animate-swap flex items-start gap-3 text-row text-white"><IconCheck size={20} className="mt-1 shrink-0 text-gold" /> Your gift is on its way to being prepared. We&apos;ll email you when it&apos;s dispatched.</p>;

  return (
    <form onSubmit={submit} className="grid gap-10 md:grid-cols-[1fr_1fr] md:items-start md:gap-16">
      {/* Large preview of the selected gift (switches instantly) */}
      <div className="md:sticky md:top-[calc(var(--bar-h)+1.5rem)]">
        <div className="relative aspect-square w-full overflow-hidden bg-obsidian">
          {current?.image && <Image key={current.handle} src={current.image} alt={current.title} fill priority sizes="(min-width:768px) 40vw, 100vw" className="animate-fade object-cover" />}
        </div>
        {current && <p className="mt-3 text-ui font-medium text-white">{current.title}</p>}
      </div>

      <div className="grid gap-10">
        <fieldset>
          <legend className="mb-2 text-meta text-silver">Select your gift</legend>
          <ul className="border-t border-line">
            {choices.map((c) => (
              <li key={c.handle} className="border-b border-line">
                <label className="flex cursor-pointer items-center gap-4 py-3.5">
                  <input type="radio" name="gift" checked={handle === c.handle} onChange={() => setHandle(c.handle)} className="peer sr-only" />
                  <span aria-hidden className="grid h-5 w-5 shrink-0 place-items-center rounded-full border border-line-strong transition-colors peer-checked:border-white peer-checked:before:scale-100 peer-checked:before:opacity-100 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-gold before:h-2.5 before:w-2.5 before:scale-50 before:opacity-0 before:rounded-full before:bg-white before:transition-[transform,opacity] before:duration-[var(--dur-ui)] before:ease-[var(--ease-spring-soft)] before:content-['']" />
                  <span className="relative h-12 w-12 shrink-0 overflow-hidden bg-obsidian">{c.image && <Image src={c.image} alt="" fill sizes="48px" className="object-cover" />}</span>
                  <span className="text-[16px] text-white">{c.title}</span>
                </label>
              </li>
            ))}
          </ul>
        </fieldset>

        {current && current.variants.length > 1 && (
          <label className="grid gap-2 text-meta text-silver">Size / option
            <select name="variantId" className={`${field} appearance-none bg-black`} key={handle} required>
              {current.variants.map((v) => <option key={v.id} value={v.id}>{v.title}</option>)}
            </select>
          </label>
        )}
        {current && current.variants.length === 1 && <input type="hidden" name="variantId" value={current.variants[0].id} />}

        <div>
          <h2 className="t-sub mb-5">Delivery details</h2>
          <div className="grid gap-4 md:grid-cols-2">
            <label className="grid gap-2 text-meta text-silver md:col-span-2">Full name<input name="name" required autoComplete="name" className={field} /></label>
            <label className="grid gap-2 text-meta text-silver md:col-span-2">Address line 1<input name="line1" required autoComplete="address-line1" className={field} /></label>
            <label className="grid gap-2 text-meta text-silver md:col-span-2">Address line 2 (optional)<input name="line2" autoComplete="address-line2" className={field} /></label>
            <label className="grid gap-2 text-meta text-silver">Town / city<input name="city" required autoComplete="address-level2" className={field} /></label>
            <label className="grid gap-2 text-meta text-silver">Postcode<input name="postcode" required autoComplete="postal-code" className={field} /></label>
            <label className="grid gap-2 text-meta text-silver md:col-span-2">Country
              <select name="country" defaultValue="GB" className={`${field} appearance-none bg-black`}>
                {[["GB", "United Kingdom"], ["IE", "Ireland"], ["US", "United States"], ["CA", "Canada"], ["AU", "Australia"], ["DE", "Germany"], ["FR", "France"], ["NL", "Netherlands"], ["BE", "Belgium"], ["AE", "UAE"], ["SA", "Saudi Arabia"], ["MY", "Malaysia"], ["SG", "Singapore"]].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </label>
            <label className="grid gap-2 text-meta text-silver md:col-span-2">Phone for the courier (optional)<input name="phone" type="tel" autoComplete="tel" className={field} /></label>
            <label className="grid gap-2 text-meta text-silver md:col-span-2">A message for us (optional)
              <textarea name="message" rows={3} maxLength={500} className="w-full rounded-[22px] border border-line-strong bg-transparent px-5 py-3 text-[16px] text-white focus:border-white" />
            </label>
          </div>
        </div>

        <div>
          <button type="submit" disabled={st.s === "loading"} className={btn("primary", "lg", "w-full")}><BusyLabel busy={st.s === "loading"} idle="Claim your gift" working="Claiming…" /></button>
          <p className="t-small mt-3 text-center">No payment required. No obligation to post.</p>
          <p role="alert" className={`mt-3 text-meta ${st.s === "error" ? "text-white" : "sr-only"}`}>{st.msg}</p>
        </div>
      </div>
    </form>
  );
}
