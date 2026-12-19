"use client";

import type { ReactNode } from "react";
import { btn } from "../ui/button";

export const money = (pence: number | null | undefined) => (pence == null ? "–" : `${pence < 0 ? "-" : ""}£${(Math.abs(pence) / 100).toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
export const pounds = (pence: number | null | undefined) => (pence == null ? "" : (pence / 100).toFixed(2));
/** "12.50" → 1250. Empty → null. Invalid → NaN. */
export const toPence = (s: string) => (s.trim() === "" ? null : Math.round(Number(s) * 100));
export const toInt = (s: string) => (s.trim() === "" ? null : Number(s));

export const field = "h-11 w-full min-w-0 rounded border border-line-strong bg-transparent px-3 text-[15px] text-white focus:border-white";

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return <label className="grid content-start gap-1.5 text-meta text-silver">{label}{children}{hint && <span className="text-fine text-ash">{hint}</span>}</label>;
}

export function Stat({ label, value, sub, tone }: { label: ReactNode; value: ReactNode; sub?: ReactNode; tone?: "warn" }) {
  return (
    <div className="border-t border-line pt-4">
      <p className="text-meta text-silver">{label}</p>
      <p className={`tabular mt-1 text-[1.75rem] font-medium leading-none tracking-[-0.02em] ${tone === "warn" ? "text-gold" : "text-white"}`}>{value}</p>
      {sub && <p className="mt-2 text-fine text-ash">{sub}</p>}
    </div>
  );
}

export function Table({ head, children, caption }: { head: string[]; children: ReactNode; caption?: string }) {
  return (
    <div className="relative overflow-x-auto" tabIndex={0} role="region" aria-label={caption ?? "Table"}>
      <table className="w-full border-collapse text-left text-meta">
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead><tr className="border-b border-line text-fine text-ash">{head.map((h, i) => <th key={`${h}-${i}`} scope="col" className="whitespace-nowrap px-3 py-2.5 font-medium first:pl-0">{h || <span className="sr-only">Actions</span>}</th>)}</tr></thead>
        <tbody className="divide-y divide-line">{children}</tbody>
      </table>
    </div>
  );
}
export const Td = ({ children, className = "" }: { children?: ReactNode; className?: string }) => <td className={`px-3 py-3 align-top first:pl-0 ${className}`}>{children}</td>;

export function Save({ busy, msg, onClick, label = "Save" }: { busy: boolean; msg: string; onClick: () => void; label?: string }) {
  return (
    <div className="flex items-center gap-4">
      <button type="button" onClick={onClick} disabled={busy} className={btn("primary", "sm")}>{busy ? "Saving…" : label}</button>
      <p role="status" className="text-meta text-silver">{msg}</p>
    </div>
  );
}
