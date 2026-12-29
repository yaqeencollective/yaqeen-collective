"use client";
import { useState } from "react";
/** A code shown large with one tap to copy. */
export function CopyCode({ code }: { code: string }) {
  const [done, setDone] = useState(false);
  return (
    <button type="button" onClick={async () => { try { await navigator.clipboard.writeText(code); setDone(true); setTimeout(() => setDone(false), 2000); } catch { /* the code stays visible to copy by hand */ } }}
      className="press mt-8 flex w-full max-w-sm items-center justify-between border-y border-heritage-obsidian/30 py-5 text-left" aria-label={`Copy code ${code}`}>
      <span className="font-mono text-[1.5rem] tracking-[0.08em]">{code}</span>
      <span className="text-[0.85rem] text-heritage-stone" role="status">{done ? "Copied" : "Copy"}</span>
    </button>
  );
}
