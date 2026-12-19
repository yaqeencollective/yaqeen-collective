"use client";

import { useEffect, useState } from "react";
import { btn } from "../ui/button";
import { field } from "./ui";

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
        const { createClient } = await import("@/lib/supabase/client");
        const { error } = await createClient().auth.signInWithOtp({ email, options: { shouldCreateUser: false, emailRedirectTo: `${location.origin}${location.pathname.startsWith("/admin") ? location.pathname : "/admin"}` } });
        if (error) setErr("Could not send the link. Check the address and try again."); else setSent(true);
      }}>
        <h2 className="t-sub">Sign in</h2>
        <label className="grid gap-1.5 text-meta text-silver">Email<input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={field} /></label>
        <button type="submit" className={btn("primary", "md")}>Email me a sign-in link</button>
        <p role="status" className="text-meta text-silver">{sent ? "Check your inbox for the link." : err}</p>
      </form>
    );
  }
  return <>{children(session.access_token, async () => { const { createClient } = await import("@/lib/supabase/client"); await createClient().auth.signOut(); })}</>;
}
