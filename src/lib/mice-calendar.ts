import { eventVenueCluster, VENUE_CLUSTERS } from "./analytics";
import type { MiceEvent } from "./mice";
import { singaporeParts } from "./mice-browsing";

export function calendarWeekStart(day: string) {
  const date = new Date(`${day}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() - (date.getUTCDay() + 6) % 7);
  return date.toISOString().slice(0, 10);
}

/** Group published start dates only; never turn date-only events into timed events. */
export function miceCalendarGroups(events: MiceEvent[], from: string, to: string, selectedDate: string | null = null) {
  const scoped = events.filter((e) => {
    const day = singaporeParts(e.start_time).date;
    return day >= from && day <= to && (!selectedDate || day === selectedDate);
  }).sort((a, b) => Date.parse(a.start_time) - Date.parse(b.start_time) || a.id.localeCompare(b.id));
  const weeks = [...new Set(scoped.map((e) => calendarWeekStart(singaporeParts(e.start_time).date)))];
  return weeks.map((week) => ({
    week,
    clusters: VENUE_CLUSTERS.map((cluster) => ({
      ...cluster,
      events: scoped.filter((e) => calendarWeekStart(singaporeParts(e.start_time).date) === week && (eventVenueCluster(e) ?? "other") === cluster.id),
    })).filter((cluster) => cluster.events.length > 0),
  }));
}