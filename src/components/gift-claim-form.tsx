"use client";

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
    return <p role="status" className="flex items-start gap-3 text-[17px] text-white"><IconCheck size={20} className="mt-1 shrink-0 text-gold" /> Your gift is on its way to being prepared. We&apos;ll email you when it&apos;s dispatched.</p>;

  return (
    <form onSubmit={submit} className="grid gap-8">
      <fieldset>
        <legend className="mb-4 text-[14px] text-silver">Choose your gift</legend>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          {choices.map((c) => (
            <label key={c.handle} className="cursor-pointer">
              <input type="radio" name="gift" checked={handle === c.handle} onChange={() => setHandle(c.handle)} className="peer sr-only" />
              <span className="block border border-line p-2 transition-colors peer-checked:border-white peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-gold">
                <span className="relative block aspect-square overflow-hidden bg-obsidian">{c.image && <Image src={c.image} alt="" fill sizes="200px" className="object-cover" />}</span>
                <span className="mt-2 block text-[14px] text-white">{c.title}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      {current && current.variants.length > 1 && (
        <label className="grid gap-2 text-[14px] text-silver">Size / option
          <select name="variantId" className={`${field} appearance-none bg-black`} key={handle} required>
            {current.variants.map((v) => <option key={v.id} value={v.id}>{v.title}</option>)}
          </select>
        </label>
      )}
      {current && current.variants.length === 1 && <input type="hidden" name="variantId" value={current.variants[0].id} />}
      <div className="grid gap-4 md:grid-cols-2">
        <label className="grid gap-2 text-[14px] text-silver md:col-span-2">Full name<input name="name" required autoComplete="name" className={field} /></label>
        <label className="grid gap-2 text-[14px] text-silver md:col-span-2">Address line 1<input name="line1" required autoComplete="address-line1" className={field} /></label>
        <label className="grid gap-2 text-[14px] text-silver md:col-span-2">Address line 2 (optional)<input name="line2" autoComplete="address-line2" className={field} /></label>
        <label className="grid gap-2 text-[14px] text-silver">Town / city<input name="city" required autoComplete="address-level2" className={field} /></label>
        <label className="grid gap-2 text-[14px] text-silver">Postcode<input name="postcode" required autoComplete="postal-code" className={field} /></label>
        <label className="grid gap-2 text-[14px] text-silver">Country
          <select name="country" defaultValue="GB" className={`${field} appearance-none bg-black`}>
            {[["GB", "United Kingdom"], ["IE", "Ireland"], ["US", "United States"], ["CA", "Canada"], ["AU", "Australia"], ["DE", "Germany"], ["FR", "France"], ["NL", "Netherlands"], ["BE", "Belgium"], ["AE", "UAE"], ["SA", "Saudi Arabia"], ["MY", "Malaysia"], ["SG", "Singapore"]].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
        <label className="grid gap-2 text-[14px] text-silver">Phone for the courier (optional)<input name="phone" type="tel" autoComplete="tel" className={field} /></label>
        <label className="grid gap-2 text-[14px] text-silver md:col-span-2">A message for us (optional)
          <textarea name="message" rows={3} maxLength={500} className="w-full rounded-[22px] border border-line-strong bg-transparent px-5 py-3 text-[16px] text-white focus:border-white" />
        </label>
      </div>
      <div>
        <button type="submit" disabled={st.s === "loading"} className={btn("primary", "lg")}>{st.s === "loading" ? "Claiming…" : "Claim your gift"}</button>
        <p role="alert" className={`mt-3 text-[13px] ${st.s === "error" ? "text-white" : "sr-only"}`}>{st.msg}</p>
      </div>
    </form>
  );
}
