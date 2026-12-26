"use client";

import { AdminScreen, Async, useAdminGet } from "./admin-frame";

type Data = { total: number; marketable: number; subscribers: number; segments: { key: string; label: string; people: number; marketable: number }[]; notes: string[] };

export function AudienceScreen({ token }: { token: string }) {
  const { data, loading, error, reload } = useAdminGet<Data>(token, "/api/admin/audience");
  return (
    <Async loading={loading} error={error} retry={reload}>
      {data && (
        <div className="grid max-w-3xl gap-8">
          <p className="text-meta text-silver">One customer database: customers, waitlists, subscribers, wholesale enquiries and orders (test orders excluded). People appear in a segment because of something they did. &ldquo;Can email&rdquo; counts only people with a recorded marketing permission that has not been withdrawn. Nothing here sends anything.</p>
          <dl className="grid gap-6 sm:grid-cols-3">
            {[["People", data.total], ["Can email (marketing permission)", data.marketable], ["Subscribers", data.subscribers]].map(([k, v]) => <div key={String(k)}><dt className="text-meta text-silver">{k}</dt><dd className="t-sub tabular text-white">{v}</dd></div>)}
          </dl>
          <table className="w-full text-meta"><thead><tr className="text-left text-silver"><th className="py-2">Segment</th><th className="tabular">People</th><th className="tabular">Can email</th></tr></thead>
            <tbody>{data.segments.map((s) => <tr key={s.key} className="border-t border-line"><td className="py-2 text-white">{s.label}</td><td className="tabular text-white">{s.people}</td><td className="tabular text-white">{s.marketable}</td></tr>)}</tbody></table>
          <ul className="space-y-1 text-meta text-ash">{data.notes.map((n) => <li key={n}>{n}</li>)}</ul>
        </div>
      )}
    </Async>
  );
}
export function AudienceApp({ configured }: { configured: boolean }) { return <AdminScreen configured={configured}>{(token) => <AudienceScreen token={token} />}</AdminScreen>; }
