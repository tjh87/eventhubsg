/** Shared logic for the "days ahead" window: how many days from today the feed covers. */

/** Longest window the control offers, counting today as day 1. */
export const MAX_DAYS_AHEAD = 21;

/** Offset in days from today (0 = today only … 20 = 21 days) that a from/to range covers, or null. */
export function daysAheadOffset(from: string, to: string, today: string): number | null {
  if (from !== today || !to) return null;
  const a = Date.parse(`${today}T00:00:00Z`);
  const b = Date.parse(`${to}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  const offset = Math.round((b - a) / 86400_000);
  return offset >= 0 && offset < MAX_DAYS_AHEAD ? offset : null;
}

/** "Next 7 days" / "Today only" / "Any" */
export function daysAheadLabel(offset: number | null): string {
  if (offset === null) return "Any";
  if (offset === 0) return "Today only";
  return `Next ${offset + 1} days`;
}

/** The number shown in the typed box: days to view ahead, counting today as day 1. */
export function daysAheadCount(offset: number | null): number | null {
  return offset === null ? null : offset + 1;
}

/** Typed text -> offset, clamped to 1..21 days. Null means empty or unparseable. */
export function typedDaysToOffset(text: string): number | null {
  const t = text.trim();
  if (!t) return null;
  const n = Number(t);
  if (!Number.isFinite(n)) return null;
  const days = Math.min(MAX_DAYS_AHEAD, Math.max(1, Math.round(n)));
  return days - 1;
}

/** Which quick date pill, if any, matches this offset. */
export function daysAheadPreset(offset: number): string {
  return offset === 0 ? "today" : offset === 6 ? "week" : offset === 13 ? "14d" : offset === 20 ? "21d" : "";
}
