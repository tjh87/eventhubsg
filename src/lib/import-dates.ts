import { singaporeDayKey } from "./event-today";

/** Anchor relative dates to one Singapore instant, including at the year boundary. */
export function importDateContext(now = Date.now()): string {
  const today = singaporeDayKey(now);
  const tomorrow = singaporeDayKey(now + 86_400_000);
  return `Today is ${today} in Singapore (Asia/Singapore, UTC+08:00). Tomorrow is ${tomorrow}. Resolve relative dates on this Singapore calendar. Preserve explicitly published dates, years and time zones. Never roll a past date forward.`;
}

export function singaporeImportYear(now = Date.now()): number {
  return Number(singaporeDayKey(now).slice(0, 4));
}
