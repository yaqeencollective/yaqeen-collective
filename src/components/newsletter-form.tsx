"use client";

import { useId, useState } from "react";
import type { NewsletterConfig } from "@/lib/content/types";
import { btn } from "./ui/button";
import { IconCheck } from "./ui/icons";

type Status = "idle" | "loading" | "done" | "error";

/** Email + explicit (unticked) consent. Honeypot field catches bots; consent wording is stored verbatim server-side. */
export function NewsletterForm({
  config,
  source,
  onDone,
  tone = "default",
}: {
  config: Pick<NewsletterConfig, "consentText" | "incentive">;
  source: "footer" | "landing" | "prompt";
  onDone?: () => void;
  tone?: "default" | "compact";
}) {
  const id = useId();
  const [status, setStatus] = useState<Status>("idle");
  const [message, setMessage] = useState("");

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setStatus("loading");
    try {
      const res = await fetch("/api/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: f.get("email"), consent: f.get("consent") === "on", website: f.get("website"), source }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string; already?: boolean };
      if (!res.ok) {
        setStatus("error");
        setMessage(data.error ?? "Something went wrong. Please try again.");
        return;
      }
      setStatus("done");
      setMessage(data.already ? "You're already on the list." : "Thank you — you're on the list.");
      onDone?.();
    } catch {
      setStatus("error");
      setMessage("Connection problem. Please try again.");
    }
  }

  if (status === "done") {
    return (
      <p role="status" className="flex items-center gap-2 text-[15px] text-white">
        <IconCheck size={18} className="text-gold" /> {message}
        {config.incentive.enabled && <span className="text-silver"> We&apos;ll email your {config.incentive.label.toLowerCase()}.</span>}
      </p>
    );
  }

  const compact = tone === "compact";
  return (
    <form onSubmit={submit} noValidate={false} className="w-full">
      <div className={`flex gap-2 ${compact ? "flex-col" : "flex-col sm:flex-row"}`}>
        <label htmlFor={`${id}-email`} className="sr-only">Email address</label>
        <input
          id={`${id}-email`}
          name="email"
          type="email"
          required
          autoComplete="email"
          inputMode="email"
          placeholder="Email address"
          className="h-12 w-full min-w-0 grow rounded-full border border-line-strong bg-transparent px-5 text-[16px] text-white placeholder:text-ash transition-colors hover:border-white/50 focus:border-white"
        />
        <input name="website" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] h-0 w-0 opacity-0" />
        <button type="submit" disabled={status === "loading"} className={btn("primary", "md", "h-12 shrink-0")}>
          {status === "loading" ? "Joining…" : "Join"}
        </button>
      </div>
      <label className="mt-3 flex cursor-pointer items-start gap-3 text-[13px] leading-snug text-silver">
        <input type="checkbox" name="consent" required className="mt-0.5 h-4 w-4 shrink-0 accent-[#c5ac80]" />
        <span>{config.consentText}</span>
      </label>
      <p role="alert" className={`mt-3 text-[13px] ${status === "error" ? "text-white" : "sr-only"}`}>{status === "error" ? message : ""}</p>
    </form>
  );
}
