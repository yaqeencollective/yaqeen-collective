import { NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase/server";
import { allowRequest } from "@/lib/rate-limit";
import { deliver } from "@/lib/email";
import { renderDesign } from "@/lib/email-design";

/**
 * Emails the founder a one-time sign-in code, typed into the installed app (an emailed LINK opens in the phone's default browser, which has its own
 * separate storage, so it can never sign the installed app in). Only a registered administrator receives anything, and the answer is always the same, so
 * the endpoint reveals nothing about who is an admin. Rate limited. The code is Supabase's own one-time token (verified in the browser with verifyOtp).
 */
export async function POST(req: Request) {
  const ok = NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  const b = (await req.json().catch(() => null)) as { email?: unknown } | null;
  const email = typeof b?.email === "string" ? b.email.trim().toLowerCase() : "";
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length > 200) return ok;
  if (!(await allowRequest(req, "admin_code", 6, 900))) return NextResponse.json({ error: "Too many requests. Wait a few minutes." }, { status: 429 });
  try {
    const db = createServerClient();
    const { data: user } = await db.from("admins").select("user_id").limit(1000);
    const ids = new Set(((user ?? []) as { user_id: string }[]).map((a) => a.user_id));
    const { data: list } = await db.auth.admin.listUsers({ page: 1, perPage: 200 });
    const found = list?.users.find((u) => (u.email ?? "").toLowerCase() === email && ids.has(u.id));
    if (!found) return ok;
    const { data: link, error } = await db.auth.admin.generateLink({ type: "magiclink", email });
    const token = link?.properties?.email_otp;
    if (error || !token) return ok;
    const em = renderDesign({ kind: "transactional", title: "Your Yaqeen sign-in code", preheader: "Type this code into the app.", headline: `Your code is ${token}`, paragraphs: ["Type this code into the Yaqeen app to sign in. It works once and expires shortly.", "If you did not ask for it, ignore this email."], theme: "dark", note: "Do not tap any link to sign in on a phone: type the code in the app so you stay signed in there." });
    await deliver(db as never, "admin_sign_in_code", { to: email, subject: `Your Yaqeen sign-in code: ${token}`, text: `Your Yaqeen sign-in code is ${token}. Type it into the app. It works once. If you did not ask for it, ignore this email.`, html: em.html }, { dedupeKey: `admin-code:${email}:${Date.now()}` });
  } catch { /* the answer never changes */ }
  return ok;
}
