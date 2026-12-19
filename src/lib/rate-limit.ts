import "server-only";
import { createHash } from "node:crypto";
import { dbReady } from "./db-ready";

/**
 * Abuse protection for public endpoints, kept in the database (hit_rate_limit, migration 008) so it holds across serverless instances.
 * The key is a salted hash of the caller's address and the endpoint; no raw address is stored. It fails OPEN on a database fault
 * (a customer must never be locked out of paying because the limiter is down) and does nothing when no database is connected.
 */
export async function allowRequest(req: Request, bucket: string, max: number, windowSeconds: number): Promise<boolean> {
  if (!dbReady()) return true;
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || req.headers.get("x-real-ip") || "unknown";
  const key = createHash("sha256").update(`${process.env.RATE_LIMIT_SALT ?? "yaqeen"}:${bucket}:${ip}`).digest("hex").slice(0, 40);
  try {
    const { createServerClient } = await import("./supabase/server");
    const { data, error } = await createServerClient().rpc("hit_rate_limit", { p_key: `${bucket}:${key}`, p_window_seconds: windowSeconds, p_max: max });
    if (error) return true;
    return data !== false;
  } catch {
    return true;
  }
}
