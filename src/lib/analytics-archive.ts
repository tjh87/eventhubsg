import { analyticsEvents, type AnalyticsEvent } from "./analytics";
import type { EventRow } from "./events";
import type { MiceEvent } from "./mice";

/** Retain the full archive; browsing expiry and default category filters do not apply. */
export function combineAnalyticsArchive(events: EventRow[], mice: MiceEvent[]): AnalyticsEvent[] {
  return analyticsEvents([...events, ...mice.map((e): AnalyticsEvent => ({
    ...e, id: `mice:${e.id}`, city: "Singapore", primary_source: "mice", category: e.category ?? "Other",
    summary: null, why_go: [], tags: ["MICE"], additional_links: {},
    host_name: null, host_followers: null, host_event_count: null, confidence: null,
    is_approval_required: false, tickets_sold: null, tickets_remaining: null, rsvp_count: 0,
  }))]);
}