/** Versioned storage for editable email copy: a published version, an optional draft, and the last ten published versions to restore. Pure. */
import type { Override } from "./email-overrides";
export type Entry = { published: Override; draft?: Override | null; history: { at: string; override: Override }[] };
export type Store = Record<string, Entry>;
const empty = (): Entry => ({ published: {}, draft: null, history: [] });
/** Accepts the older flat shape (a bare override) as the published version. */
export function entryOf(store: Record<string, unknown> | null | undefined, kind: string): Entry {
  const v = (store ?? {})[kind] as Record<string, unknown> | undefined; if (!v || typeof v !== "object") return empty();
  if ("published" in v || "history" in v || "draft" in v) return { published: (v.published as Override) ?? {}, draft: (v.draft as Override) ?? null, history: Array.isArray(v.history) ? (v.history as Entry["history"]).slice(0, 10) : [] };
  return { published: v as Override, draft: null, history: [] };
}
export const saveDraft = (e: Entry, o: Override): Entry => ({ ...e, draft: o });
export function publish(e: Entry, o: Override, at: string): Entry {
  const hist = Object.keys(e.published).length ? [{ at, override: e.published }, ...e.history] : e.history;
  return { published: o, draft: null, history: hist.slice(0, 10) };
}
export function restore(e: Entry, index: number, at: string): Entry | null {
  const h = e.history[index]; if (!h) return null;
  const hist = [{ at, override: e.published }, ...e.history.filter((_, i) => i !== index)];
  return { published: h.override, draft: null, history: hist.slice(0, 10) };
}
