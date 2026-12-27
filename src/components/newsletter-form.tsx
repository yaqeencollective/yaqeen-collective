"use client";

import { BusyLabel } from "./ui/spinner";
import { useId, useState } from "react";
import type { SignupView } from "@/lib/signup";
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
  config: Pick<SignupView, "consentText" | "offer" | "cta">;
  source: "footer" | "home" | "landing" | "prompt" | "cart";
  onDone?: () => void;
  tone?: "default" | "compact";
}) {
  const id = useId();
  const [status, setStatus] = useState<Status>("idle");
  const [message, setMessage] = useState("");
  const [code, setCode] = useState<string | null>(null);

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
      const data = (await res.json().catch(() => ({}))) as { error?: string; already?: boolean; code?: string };
      if (!res.ok) {
        setStatus("error");
        setMessage(data.error ?? "Something went wrong. Please try again.");
        return;
      }
      setStatus("done");
      setCode(data.code ?? null);
      setMessage(data.already ? "You're already on the list." : "Thank you. You're on the list.");
      onDone?.();
    } catch {
      setStatus("error");
      setMessage("Connection problem. Please try again.");
    }
  }

  if (status === "done") {
    return (
      <div role="status" className="animate-swap text-ui text-white">
        <p className="flex items-center gap-2"><IconCheck size={18} className="text-gold" /> {message}</p>
        {code && (
          <p className="mt-4 text-silver">
            Your single-use code, valid for 30 days on your first order:
            <span className="tabular mt-2 block w-fit select-all rounded-full border border-line-strong px-5 py-2.5 text-row font-medium tracking-[0.08em] text-white">{code}</span>
            <span className="mt-2 block text-meta text-ash">Enter it at checkout. Save it now, as we can&apos;t show it again.</span>
          </p>
        )}
      </div>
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
        <button type="submit" disabled={status === "loading"} className={btn("primary", "md", "h-12 shrink-0 whitespace-nowrap")}>
          <BusyLabel busy={status === "loading"} idle={config.cta} working="Joining…" />
        </button>
      </div>
      <label className="mt-3 flex min-h-11 cursor-pointer items-start gap-3 text-meta leading-snug text-silver">
        <input type="checkbox" name="consent" required className="mt-0.5 shrink-0" />
        <span>{config.consentText}</span>
      </label>
      <p role="alert" className={`mt-3 text-meta ${status === "error" ? "text-white" : "sr-only"}`}>{status === "error" ? message : ""}</p>
    </form>
  );
}
