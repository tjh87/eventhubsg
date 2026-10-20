/** Singapore has a fixed UTC+8 offset and no daylight saving changes. */
export function isEventToday(event: { start_time: string; end_time: string | null }, now: number): boolean {
  const offset = 8 * 3600_000;
  const dayStart = Math.floor((now + offset) / 86400_000) * 86400_000 - offset;
  const start = Date.parse(event.start_time);
  const end = event.end_time ? Date.parse(event.end_time) : start;
  return Number.isFinite(start) && start < dayStart + 86400_000
    && (start >= dayStart || (Number.isFinite(end) && end > dayStart));
}