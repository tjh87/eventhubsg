/** Date-only end timestamps are exclusive; display the last published Singapore day. */
export function miceEndDay(event: { start_time: string; end_time?: string | null; date_only?: boolean }): string | null {
  if (!event.end_time) return null;
  const end = Date.parse(event.end_time);
  if (!Number.isFinite(end) || end <= Date.parse(event.start_time)) return null;
  const singaporeEnd = new Date(end + 8 * 3600_000).toISOString();
  const exclusive = event.date_only && singaporeEnd.slice(11, 23) === "00:00:00.000";
  return new Date(end + 8 * 3600_000 - (exclusive ? 1 : 0)).toISOString().slice(0, 10);
}