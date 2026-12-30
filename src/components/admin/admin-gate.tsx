"use client";

import { useEffect, useState } from "react";
import { btn } from "../ui/button";
import { field } from "./ui";
import { magicLinkTarget } from "@/lib/admin-redirect";

type Session = { access_token: string; user: { email?: string } };

/**
 * Sign-in wrapper for every admin screen. The browser only holds a Supabase session; each API call sends its token and the server
 * checks the admins allow-list. Nothing is rendered from admin data until the server says yes (401/403 show the reason only).
 */
export function AdminGate({ configured, children }: { configured: boolean; children: (token: string, signOut: () => void) => React.ReactNode }) {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [err, setErr] = useState("");
  const [code, setCode] = useState("");

  useEffect(() => {
    if (!configured) return;
    let off = () => {};
    (async () => {
      const { createClient } = await import("@/lib/supabase/client");
      const sb = createClient();
      const { data } = await sb.auth.getSession();
      setSession((data.session as Session | null) ?? null);
      const sub = sb.auth.onAuthStateChange((_e, s) => setSession((s as Session | null) ?? null));
      off = () => sub.data.subscription.unsubscribe();
    })().catch(() => setSession(null));
    return () => off();
  }, [configured]);

  if (!configured) return <div className="max-w-xl"><h2 className="t-sub">Admin needs Supabase</h2><p className="t-body mt-3">Connect Supabase (see docs/SETUP.md) and add your account to the admins list. Nothing is shown here until then.</p></div>;
  if (session === undefined) return <p className="text-meta text-silver" role="status">Checking your session…</p>;

  if (!session) {
    return (
      <form className="grid max-w-sm gap-4" onSubmit={async (e) => {
        e.preventDefault(); setErr("");
        const r = await fetch("/api/admin-auth/code", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }) });
        if (r.status === 429) setErr("Too many requests. Wait a few minutes and try again."); else if (!r.ok) setErr("Could not send the code. Try again."); else setSent(true);
      }}>
        <h2 className="t-sub">Sign in</h2>
        <label className="grid gap-1.5 text-meta text-silver">Email<input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={field} /></label>
        <button type="submit" className={btn("primary", "md")}>{sent ? "Send a new code" : "Email me a sign-in code"}</button>
        <p role="status" className="text-meta text-silver">{sent ? "If this address is an administrator, a 6-digit code is on its way. Type it below. Do not tap any link: type the code here so you stay signed in in this app." : err}</p>
        {sent && (
          <div className="grid gap-3 border-t border-line pt-4">
            <label className="grid gap-1.5 text-meta text-silver">Code from the email<input inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]*" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 10))} className={field} /></label>
            <button type="button" disabled={code.length < 6} className={btn("primary", "md")} onClick={async () => {
              setErr("");
              const { createClient } = await import("@/lib/supabase/client");
              const sb = createClient();
              let { error } = await sb.auth.verifyOtp({ email, token: code, type: "email" });
              if (error) ({ error } = await sb.auth.verifyOtp({ email, token: code, type: "magiclink" }));
              if (error) setErr("That code did not work. Request a new one and try again.");
            }}>Sign in with code</button>
            {err && <p role="alert" className="text-meta text-gold">{err}</p>}
          </div>
        )}
      </form>
    );
  }
  return <>{children(session.access_token, async () => { const { createClient } = await import("@/lib/supabase/client"); await createClient().auth.signOut(); })}</>;
}
