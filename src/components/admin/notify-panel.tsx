"use client";
import { useEffect, useState } from "react";
import { btn } from "../ui/button";
import { adminFetch } from "./api";

const b64ToU8 = (s: string) => { const p = "=".repeat((4 - (s.length % 4)) % 4); const r = atob((s + p).replace(/-/g, "+").replace(/_/g, "/")); return Uint8Array.from([...r].map((c) => c.charCodeAt(0))); };

/** Notification controls: send yourself a test briefing now, and turn on push notifications on this device (where the browser supports it). */
export function NotifyPanel({ token }: { token: string }) {
  const [msg, setMsg] = useState(""); const [push, setPush] = useState<"unsupported" | "off" | "on">("off");
  useEffect(() => { if (!("serviceWorker" in navigator) || !("PushManager" in window)) { setPush("unsupported"); return; } navigator.serviceWorker.ready.then((r) => r.pushManager.getSubscription()).then((s) => setPush(s ? "on" : "off")).catch(() => setPush("unsupported")); }, []);
  const test = async () => { setMsg("Sending…"); const r = await adminFetch<{ sent?: boolean; reason?: string }>(token, "/api/admin/notify", { method: "POST", body: { op: "test_briefing" } }); setMsg(r.ok && r.data.sent ? "Sent. Check your inbox (and spam) in a minute." : r.data.error ?? r.data.reason ?? "Not sent."); };
  const enable = async () => {
    setMsg("Asking your device…");
    try {
      if ((await Notification.requestPermission()) !== "granted") { setMsg("Notifications were not allowed on this device."); return; }
      const k = await adminFetch<{ key?: string }>(token, "/api/admin/notify"); if (!k.data.key) { setMsg("Push is not configured yet."); return; }
      const reg = await navigator.serviceWorker.ready; const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToU8(k.data.key) });
      const r = await adminFetch(token, "/api/admin/notify", { method: "POST", body: { op: "subscribe", subscription: sub.toJSON() } }); setPush(r.ok ? "on" : "off"); setMsg(r.ok ? "Push notifications are on for this device." : r.data.error ?? "Could not save.");
    } catch { setMsg("This browser could not turn on notifications. On iPhone, install the app to the Home Screen first."); }
  };
  const pushTest = async () => { const r = await adminFetch(token, "/api/admin/notify", { method: "POST", body: { op: "test_push" } }); setMsg(r.ok ? "Test notification sent to your devices." : r.data.error ?? "Could not send."); };
  return (
    <section aria-label="Notifications" className="border-t border-line pt-8">
      <h2 className="t-h3 text-white">Notifications</h2>
      <p className="mt-2 max-w-xl text-meta text-silver">The morning email arrives from 7:00 UK on days when something needs posting or approving, and never when nothing does. Push sends a short alert to this device.</p>
      <div className="mt-4 flex flex-wrap gap-3"><button className={btn("outline", "md")} onClick={test}>Email me a test briefing now</button>
        {push !== "unsupported" && (push === "on" ? <button className={btn("outline", "md")} onClick={pushTest}>Send a test push</button> : <button className={btn("outline", "md")} onClick={enable}>Turn on push on this device</button>)}</div>
      <p role="status" className="mt-3 text-meta text-gold">{msg}{push === "unsupported" ? " Push is not available in this browser." : ""}</p>
    </section>
  );
}
