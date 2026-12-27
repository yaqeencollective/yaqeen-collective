"use client";

import { useState } from "react";
import { btn } from "@/components/ui/button";

export function UnsubscribeClient({ token }: { token: string }) {
  const [s, setS] = useState<"idle" | "busy" | "done" | "error">("idle");
  async function go() {
    setS("busy");
    const r = await fetch("/api/winter-drop/unsubscribe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token }) }).catch(() => null);
    setS(r?.ok ? "done" : "error");
  }
  if (s === "done") return <p role="status" className="mt-8 text-row text-white">You are unsubscribed. We will not email you again about this.</p>;
  return (
    <div className="mt-8">
      <button onClick={go} disabled={s === "busy"} className={btn("primary", "lg")}>{s === "busy" ? "Working…" : "Unsubscribe me"}</button>
      <p role="alert" className={`mt-3 text-meta ${s === "error" ? "text-white" : "sr-only"}`}>{s === "error" ? "That did not work. Please email support@yaqeencollective.com." : ""}</p>
    </div>
  );
}
