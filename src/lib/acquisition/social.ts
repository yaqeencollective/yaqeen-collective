/**
 * Social Media agent (rules only, no model, no cost). It reads approved calendar items and works out what is due, overdue, waiting for a
 * confirmation and ready to export. Until an official integration is connected it only prepares and tracks: it never posts, and a post is
 * "published" only when the founder records it or a platform confirms it. Nothing here invents a confirmation or a figure.
 */
export type QueueItem = { id: string; title: string; stage: string; platform: "instagram" | "tiktok" | "both"; format: string; publish_on: string | null; approved_at: string | null; publish_state: "none" | "exported" | "manually_posted" | "platform_confirmed"; platform_ref: string | null; flags?: string[] };
export type Connection = { platform: string; status: string };
export type QueueEntry = QueueItem & { lane: "overdue" | "due_today" | "this_week" | "later" | "unscheduled" | "awaiting_record" | "done"; action: string };

const daysTo = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);

export function publishingQueue(items: QueueItem[], today: string): { entries: QueueEntry[]; counts: Record<QueueEntry["lane"], number> } {
  const entries: QueueEntry[] = [];
  for (const i of items) {
    if (!i.approved_at || !["approved", "scheduled", "published"].includes(i.stage)) continue;       // only what the founder approved
    let lane: QueueEntry["lane"]; let action: string;
    if (i.publish_state === "manually_posted" || i.publish_state === "platform_confirmed") { lane = "done"; action = i.publish_state === "platform_confirmed" ? "Confirmed by the platform." : "Recorded as posted by you."; }
    else if (!i.publish_on) { lane = "unscheduled"; action = "Choose a publish date."; }
    else {
      const d = daysTo(today, i.publish_on);
      if (d < 0) { lane = "overdue"; action = i.publish_state === "exported" ? "Exported. Post it, then record when you did." : "Past its date. Export it and post, or move the date."; }
      else if (d === 0) { lane = "due_today"; action = i.publish_state === "exported" ? "Exported. Post it, then record it." : "Export the files and caption, then post."; }
      else if (d <= 7) { lane = "this_week"; action = i.publish_state === "exported" ? "Exported and waiting for its date." : "Export when ready."; }
      else { lane = "later"; action = "Scheduled further ahead."; }
    }
    if (i.publish_state === "exported" && lane === "done") lane = "awaiting_record";
    entries.push({ ...i, lane, action });
  }
  const rank = { overdue: 0, due_today: 1, this_week: 2, unscheduled: 3, later: 4, awaiting_record: 5, done: 6 } as const;
  entries.sort((a, b) => rank[a.lane] - rank[b.lane] || (a.publish_on ?? "9999").localeCompare(b.publish_on ?? "9999"));
  const counts = { overdue: 0, due_today: 0, this_week: 0, later: 0, unscheduled: 0, awaiting_record: 0, done: 0 } as Record<QueueEntry["lane"], number>;
  for (const e of entries) counts[e.lane]++;
  return { entries, counts };
}

/** Which publishing route each platform is on. Anything but "connected" means manual export; automatic posting needs an official connection and your approval. */
export function publishingRoutes(connections: Connection[]): { platform: string; route: "manual_export" | "api_ready"; note: string }[] {
  return (["instagram", "tiktok"] as const).map((p) => {
    const c = connections.find((x) => x.platform === p);
    return c?.status === "connected" ? { platform: p, route: "api_ready" as const, note: "Connected. Posting still needs your approval for each item." }
      : { platform: p, route: "manual_export" as const, note: "Not connected. Export the files and caption, post it yourself, then record the date here." };
  });
}
