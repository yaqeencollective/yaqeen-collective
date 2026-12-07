"use client";

import { btn } from "../ui/button";
import { useState } from "react";
import { AdminScreen, Async, Empty, dateShort, useAdminGet } from "./admin-frame";
import { adminFetch } from "./api";
import { Table, Td } from "./ui";

const KINDS = [["messages", "Messages"], ["wholesale", "Trade enquiries"], ["reviews", "Reviews"], ["subscribers", "Subscribers"]] as const;
type Kind = (typeof KINDS)[number][0];
type Row = Record<string, string | number | boolean | string[] | null>;
const NEXT: Record<Kind, string[]> = { messages: ["new", "answered", "archived"], wholesale: ["new", "contacted", "quoted", "won", "lost", "archived"], reviews: ["pending", "approved", "hidden"], subscribers: [] };

export function PeopleScreen({ token }: { token: string }) {
  const [kind, setKind] = useState<Kind>("messages");
  const { data, loading, error, reload } = useAdminGet<{ rows: Row[]; total: number }>(token, `/api/admin/people?kind=${kind}`);
  const [msg, setMsg] = useState("");
  async function setStatus(id: string, status: string) { const r = await adminFetch(token, "/api/admin/people", { method: "PATCH", body: { kind, id, status } }); setMsg(r.ok ? "Saved." : r.data.error ?? "Could not save."); if (r.ok) reload(); }
  async function approveImported() { const r = await adminFetch(token, "/api/admin/people", { method: "PATCH", body: { kind: "reviews", bulk: "approve_imported" } }); setMsg(r.ok ? `Published ${(r.data as { approved?: number }).approved ?? 0} imported reviews.` : r.data.error ?? "Could not save."); if (r.ok) reload(); }
  const sel = (r: Row) => <select aria-label="Status" value={String(r.status)} onChange={(e) => setStatus(String(r.id), e.target.value)} className="h-10 rounded border border-line-strong bg-black px-2 text-meta text-white">{NEXT[kind].map((s) => <option key={s} value={s}>{s}</option>)}</select>;
  return (
    <div>
      <div role="tablist" aria-label="People" className="flex flex-wrap gap-2">
        {KINDS.map(([k, l]) => <button key={k} role="tab" aria-selected={kind === k} type="button" onClick={() => { setKind(k); setMsg(""); }} className={`press min-h-11 rounded-full border px-4 text-meta font-medium transition-colors ${kind === k ? "border-white bg-white text-black" : "border-line-strong text-white hover:border-white"}`}>{l}</button>)}
      </div>
      <p role="status" className="mt-4 min-h-6 text-meta text-silver">{msg}</p>
      <div className="mt-4">
        <Async loading={loading} error={error} retry={reload}>
          {data && (data.rows.length === 0 ? <Empty>Nothing here yet.</Empty> : <>
            {kind === "messages" && <Table caption="Messages" head={["Received", "From", "About", "Message", "Status"]}>{data.rows.map((r) => <tr key={String(r.id)}><Td>{dateShort(String(r.created_at))}</Td><Td><span className="text-white">{r.name ?? "–"}</span><span className="block text-fine text-ash">{r.email}</span></Td><Td>{r.topic}{r.order_ref ? ` · ${r.order_ref}` : ""}</Td><Td className="max-w-md whitespace-pre-wrap">{r.message}</Td><Td>{sel(r)}</Td></tr>)}</Table>}
            {kind === "wholesale" && <Table caption="Trade enquiries" head={["Received", "Who", "Wants", "Notes", "Status"]}>{data.rows.map((r) => <tr key={String(r.id)}><Td>{dateShort(String(r.created_at))}</Td><Td><span className="text-white">{r.name}</span><span className="block text-fine text-ash">{r.organisation} · {r.email}</span></Td><Td>{r.quantity}{r.needed_by ? ` by ${r.needed_by}` : ""}<span className="block text-fine text-ash">{(r.products as string[] | null)?.join(", ")}</span></Td><Td className="max-w-md whitespace-pre-wrap">{r.notes}</Td><Td>{sel(r)}</Td></tr>)}</Table>}
            {kind === "reviews" && <>
              {data.rows.some((r) => r.status === "pending" && (r.source === "judgeme" || r.source === "shopify")) && <button type="button" onClick={approveImported} className={`${btn("primary", "sm")} mb-4`}>Publish all imported reviews</button>}
              <p className="mb-4 max-w-2xl text-meta text-silver">Only genuine reviews belong here (imported from Judge.me, Shopify or Google exports, or written by customers). Nothing is authored. Only approved reviews are shown on the site.</p>
              <Table caption="Reviews" head={["Product", "Rating", "Review", "Source", "Status"]}>{data.rows.map((r) => <tr key={String(r.id)}><Td>{r.product_handle ?? "Store"}</Td><Td className="tabular">{r.rating}/5</Td><Td className="max-w-md"><span className="text-white">{r.title}</span><span className="block whitespace-pre-wrap">{r.body}</span><span className="block text-fine text-ash">{r.author_name}{r.verified_purchase ? " · verified purchase" : ""}</span></Td><Td>{r.source}</Td><Td>{sel(r)}</Td></tr>)}</Table></>}
            {kind === "subscribers" && <>
              <p className="mb-4 max-w-2xl text-meta text-silver">People who agreed to marketing email, with the source of their consent. Orders alone never add anyone here.</p>
              <Table caption="Subscribers" head={["Joined", "Email", "Status", "Source", ""]}>{data.rows.map((r) => <tr key={String(r.id)}><Td>{dateShort(String(r.created_at))}</Td><Td className="text-white">{r.email}</Td><Td>{r.status}</Td><Td>{r.source}</Td><Td>{r.status === "subscribed" || r.status === "pending" ? <button type="button" onClick={() => { if (window.confirm("Unsubscribe this person? This is recorded.")) setStatus(String(r.id), "unsubscribed"); }} className="min-h-11 text-meta text-silver underline-offset-4 hover:text-white hover:underline">Unsubscribe</button> : null}</Td></tr>)}</Table></>}
          </>)}
        </Async>
      </div>
      <p className="mt-6 text-fine text-ash">The waiting list, with CSV export, is under Ramadan launch.</p>
    </div>
  );
}

export function PeopleApp({ configured }: { configured: boolean }) {
  return <AdminScreen configured={configured}>{(token) => <PeopleScreen token={token} />}</AdminScreen>;
}
