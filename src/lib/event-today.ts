/** Singapore has a fixed UTC+8 offset and no daylight saving changes. */
const SGT = 8 * 3600_000;

/** Singapore calendar day (YYYY-MM-DD) containing an instant. */
export function singaporeDayKey(now: number): string {
  return new Date(now + SGT).toISOString().slice(0, 10);
}

/** True when the event runs at any point during the given Singapore day. */
export function isEventOnDay(
  event: { start_time: string; end_time: string | null },
  day: string,
): boolean {
  const dayStart = Date.parse(`${day}T00:00:00+08:00`);
  const start = Date.parse(event.start_time);
  if (!Number.isFinite(dayStart) || !Number.isFinite(start)) return false;
  const end = event.end_time ? Date.parse(event.end_time) : start;
  return (
    start < dayStart + 86400_000 && (start >= dayStart || (Number.isFinite(end) && end > dayStart))
  );
}

/** How many of these events run at any point during the given Singapore day. */
export function countEventsOnDay(
  events: readonly { start_time: string; end_time: string | null }[],
  day: string,
): number {
  return events.filter((e) => isEventOnDay(e, day)).length;
}

export function isEventToday(
  event: { start_time: string; end_time: string | null },
  now: number,
): boolean {
  return isEventOnDay(event, singaporeDayKey(now));
}
