import { SOURCE_LABEL } from "./events";
import { isActiveFeedEvent, type FeedEvent } from "./workspace-events";

/** Events first seen or changed inside this window count as new or updated. */
export const FRESH_WINDOW_MS = 48 * 3600_000;

export type FreshEntry = { e: FeedEvent; kind: "new" | "updated" };
type FeedSource = FeedEvent["primary_source"];

/** New = first seen in the window; updated = changed later than it was first seen. */
export function freshKind(e: FeedEvent, cutoff: number): "new" | "updated" | null {
  const created = Date.parse(e.created_at);
  const updated = e.updated_at ? Date.parse(e.updated_at) : 0;
  if (created >= cutoff) return "new";
  if (updated >= cutoff && updated > created + 60_000) return "updated";
  return null;
}

/** Every active event first seen or changed in the window, earliest start first. */
export function freshEvents(events: FeedEvent[], limit = 12, now = Date.now()): FreshEntry[] {
  const cutoff = now - FRESH_WINDOW_MS;
  return events
    .filter((e) => isActiveFeedEvent(e, now))
    .map((e) => ({ e, kind: freshKind(e, cutoff) }))
    .filter((x): x is FreshEntry => x.kind !== null)
    .sort((a, b) => Date.parse(a.e.start_time) - Date.parse(b.e.start_time))
    .slice(0, limit);
}

/** Per-platform split of the new/updated list, counted under each event's own listing source. */
export function freshBySource(fresh: FreshEntry[]) {
  const rows = new Map<FeedSource, { new: number; updated: number }>();
  for (const { e, kind } of fresh) {
    const cur = rows.get(e.primary_source) ?? { new: 0, updated: 0 };
    cur[kind] += 1;
    rows.set(e.primary_source, cur);
  }
  return [...rows.entries()]
    .map(([source, v]) => ({ source, ...v, total: v.new + v.updated }))
    .sort((a, b) => b.total - a.total || a.source.localeCompare(b.source));
}

/** One-line source split used by the New & updated entry buttons. */
export function freshSummary(events: FeedEvent[], now = Date.now()): string {
  const parts = freshBySource(freshEvents(events, Infinity, now)).map(
    (s) => `${SOURCE_LABEL[s.source]} ${s.total}`,
  );
  return parts.length ? `New & updated by source: ${parts.join(" · ")}.` : "";
}
