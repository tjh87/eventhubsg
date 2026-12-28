import type { EventRow } from "./events";
import { isActiveEvent } from "./analytics";
import { isMiceTitle, miceActive, miceTitleKey, type MiceEvent } from "./mice";
import { singaporeParts } from "./mice-browsing";

export type FeedEvent = Omit<EventRow, "category" | "primary_source"> & {
  category: EventRow["category"] | "Other";
  primary_source: EventRow["primary_source"] | "mice";
  date_only?: boolean;
  is_mice?: boolean;
};
export function isActiveFeedEvent(e: FeedEvent, now: number) {
  return e.primary_source === "mice" ? miceActive({ ...e, date_only: !!e.date_only }, now) : isActiveEvent(e, now);
}
export function feedHasSource(e: FeedEvent, source: string) {
  return e.primary_source === source || (source === "mice" && !!e.is_mice) || !!e.additional_links[source];
}
export function feedMatchesWhen(e: FeedEvent, w: { from: string; to: string; timeFrom: string; timeTo: string }) {
  const { date, time } = singaporeParts(e.start_time);
  return !(w.from && date < w.from) && !(w.to && date > w.to)
    && !((w.timeFrom || w.timeTo) && e.date_only)
    && !(w.timeFrom && time < w.timeFrom) && !(w.timeTo && time > w.timeTo);
}
/** MICE listings only join the main workspace when their source text places them in AI, Tech or Finance. */
export function miceInWorkspace(e: Pick<MiceEvent, "category">): boolean {
  return e.category !== null;
}
export function combineWorkspaceEvents(events: EventRow[], mice: MiceEvent[], now: number): FeedEvent[] {
  const rows: FeedEvent[] = events.filter((e) => isActiveEvent(e, now)).map((e) => ({ ...e, additional_links: { ...e.additional_links } }));
  for (const e of mice.filter((e) => isMiceTitle(e.title) && miceActive(e, now))) {
    const day = singaporeParts(e.start_time).date;
    const title = miceTitleKey(e.title);
    const duplicate = title && rows.find((row) => miceTitleKey(row.title) === title && singaporeParts(row.start_time).date === day);
    if (duplicate) {
      duplicate.is_mice = true;
      duplicate.additional_links["mice"] = e.source_url;
      continue;
    }
    if (!miceInWorkspace(e)) continue;
    rows.push({
      ...e, id: `mice:${e.id}`, category: e.category ?? "Other", primary_source: "mice", is_mice: true,
      summary: null, why_go: [], tags: ["MICE"], city: "Singapore", host_name: null,
      host_followers: null, host_event_count: null, additional_links: {}, is_approval_required: false,
      tickets_sold: null, tickets_remaining: null, rsvp_count: 0, confidence: null,
    });
  }
  return rows.sort((a, b) => Date.parse(a.start_time) - Date.parse(b.start_time) || a.id.localeCompare(b.id));
}