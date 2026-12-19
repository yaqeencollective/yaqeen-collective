import "server-only";
import { dbReady } from "./db-ready";

type Client = { auth: { getUser: (jwt: string) => PromiseLike<{ data: { user: { id: string; email?: string } | null }; error: unknown }> }; from: (t: string) => { select: (c: string) => { eq: (c: string, v: string) => { maybeSingle: () => PromiseLike<{ data: unknown; error: unknown }> } } } };

export type AdminResult = { ok: true; userId: string; email: string | undefined; db: Client } | { ok: false; status: 401 | 403 | 503; error: string };

/**
 * Server-side admin check for every /api/admin route. The browser holds a Supabase session; it sends the access token as a bearer.
 * The token is verified with Supabase Auth, then the user must be on the `admins` allow-list. Nothing is read or written before that.
 * The check never trusts a role claim from the client and never renders data first.
 */
export async function requireAdmin(req: Request, makeClient?: () => Client): Promise<AdminResult> {
  if (!makeClient && !dbReady()) return { ok: false, status: 503, error: "The admin area needs Supabase to be connected." };
  const token = /^Bearer\s+(.+)$/i.exec(req.headers.get("authorization") ?? "")?.[1];
  if (!token) return { ok: false, status: 401, error: "Sign in required." };
  const db = makeClient ? makeClient() : ((await import("./supabase/server")).createServerClient() as unknown as Client);
  const { data, error } = await db.auth.getUser(token);
  if (error || !data.user) return { ok: false, status: 401, error: "Sign in required." };
  const { data: row } = await db.from("admins").select("user_id").eq("user_id", data.user.id).maybeSingle();
  if (!row) return { ok: false, status: 403, error: "This account is not an administrator." };
  return { ok: true, userId: data.user.id, email: data.user.email, db };
}
