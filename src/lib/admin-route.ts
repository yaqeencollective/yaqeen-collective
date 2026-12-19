import "server-only";
import { NextResponse } from "next/server";
import { requireAdmin, type AdminResult } from "./admin-auth";

type Admin = Extract<AdminResult, { ok: true }>;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AdminDb = any;

/** Runs `fn` only for a verified administrator. Every admin response is no-store and carries no data on failure. */
export async function withAdmin(req: Request, fn: (a: Admin & { db: AdminDb }) => Promise<Response>): Promise<Response> {
  const a = await requireAdmin(req);
  if (!a.ok) return NextResponse.json({ error: a.error }, { status: a.status, headers: { "Cache-Control": "no-store" } });
  try {
    const res = await fn(a as Admin & { db: AdminDb });
    res.headers.set("Cache-Control", "no-store");
    return res;
  } catch {
    return NextResponse.json({ error: "Something went wrong." }, { status: 500, headers: { "Cache-Control": "no-store" } });
  }
}

export async function audit(db: AdminDb, userId: string, action: string, subject: string, detail: Record<string, unknown> = {}) {
  try { await db.from("audit_log").insert({ actor: `admin:${userId}`, action, subject, detail }); } catch { /* the change already happened; never fail the request on logging */ }
}

export const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });
