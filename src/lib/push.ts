import "server-only";
import * as webpush from "web-push";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Db = any;
/** The server's own VAPID keys: generated once, kept in an admin-only table (no human handles a secret). */
export async function vapid(db: Db): Promise<{ publicKey: string; privateKey: string }> {
  const { data } = await db.from("push_config").select("public_key,private_key").eq("id", 1).maybeSingle();
  if (data?.public_key) return { publicKey: data.public_key, privateKey: data.private_key };
  const k = webpush.generateVAPIDKeys();
  const { error } = await db.from("push_config").insert({ id: 1, public_key: k.publicKey, private_key: k.privateKey });
  if (error) { const again = await db.from("push_config").select("public_key,private_key").eq("id", 1).maybeSingle(); if (again.data?.public_key) return { publicKey: again.data.public_key, privateKey: again.data.private_key }; throw new Error("push keys"); }
  return { publicKey: k.publicKey, privateKey: k.privateKey };
}

/** Sends a short alert to every active device. A dead subscription is switched off, never deleted. Returns how many were reached. */
export async function sendPush(db: Db, p: { title: string; body: string; url: string }): Promise<number> {
  const keys = await vapid(db);
  webpush.setVapidDetails("mailto:support@yaqeencollective.com", keys.publicKey, keys.privateKey);
  const { data } = await db.from("push_subscriptions").select("endpoint,p256dh,auth").eq("active", true).limit(50);
  let ok = 0;
  for (const s of (data ?? []) as { endpoint: string; p256dh: string; auth: string }[]) {
    try { await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(p), { TTL: 3600 }); ok++; await db.from("push_subscriptions").update({ last_ok_at: new Date().toISOString() }).eq("endpoint", s.endpoint); }
    catch (e) { const code = (e as { statusCode?: number }).statusCode; if (code === 404 || code === 410) await db.from("push_subscriptions").update({ active: false }).eq("endpoint", s.endpoint); }
  }
  return ok;
}
