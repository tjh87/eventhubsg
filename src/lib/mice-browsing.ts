import { matchesSearch } from "./search";
import { isMiceTitle, miceActive, type MiceEvent } from "./mice";

export type MiceWhen = { from: string; to: string; timeFrom: string; timeTo: string; preset: string };
export const EMPTY_MICE_WHEN: MiceWhen = { from: "", to: "", timeFrom: "", timeTo: "", preset: "" };
export function singaporeParts(iso: string) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Singapore", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(iso));
  const get = (name: string) => parts.find((p) => p.type === name)?.value ?? "";
  return { date: `${get("year")}-${get("month")}-${get("day")}`, time: `${get("hour")}:${get("minute")}` };
}
export function singaporeDay(now: number, offset = 0) { return singaporeParts(new Date(now + offset * 86400_000).toISOString()).date; }
/** Day offsets for a weekend preset. d = weekday (Mon=0…Sun=6), extra = weeks ahead. "This weekend" on a weekend starts today; "next weekend" always covers the coming Saturday and Sunday. */
export function weekendOffsets(d: number, extra: number): [number, number] {
  const start = extra > 0 ? 5 - d : d >= 5 ? 0 : 5 - d;
  return [start + extra, 6 - d + extra];
}
export function filterMiceEvents(events: MiceEvent[], filters: { query: string; categories: Set<string>; venues: Set<string>; when: MiceWhen; freshOnly?: boolean }, now: number) {
  const q = filters.query.trim().toLowerCase();
  return events.filter((e) => {
    if (!isMiceTitle(e.title) || !miceActive(e, now)) return false;
    if (filters.categories.size && (!e.category || !filters.categories.has(e.category))) return false;
    if (filters.venues.size && !filters.venues.has(e.venue_name)) return false;
    if (!matchesSearch(q, [e.title, e.description, e.venue_name, e.address, e.category])) return false;
    const { date, time } = singaporeParts(e.start_time);
    const w = filters.when;
    if ((w.from && date < w.from) || (w.to && date > w.to)) return false;
    // A date-only record has no known time; midnight must not masquerade as its start time.
    if ((w.timeFrom || w.timeTo) && (e.date_only || (w.timeFrom && time < w.timeFrom) || (w.timeTo && time > w.timeTo))) return false;
    if (filters.freshOnly && !miceFreshKind(e, now)) return false;
    return true;
  }).sort((a, b) => Date.parse(a.start_time) - Date.parse(b.start_time) || a.id.localeCompare(b.id));
}
export function miceFreshKind(e: Pick<MiceEvent, "created_at" | "updated_at">, now: number): "new" | "updated" | null {
  const cutoff = now - 48 * 3600_000;
  const created = Date.parse(e.created_at), updated = Date.parse(e.updated_at);
  return created >= cutoff ? "new" : updated >= cutoff && updated > created + 60_000 ? "updated" : null;
}