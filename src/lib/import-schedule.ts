/** Safe schedule snapshot verified with list_http_schedules on 2026-12-04.
 * Update alongside scheduler changes; never derive timing from manual import timestamps.
 */
const MICE_MINUTES: Record<string, number> = {
  "singapore-expo": 0, "marina-bay-sands": 1, "suntec-1": 2, "suntec-2": 3,
  "10times-expo": 4, "10times-sands": 5, "tradeindia-3863": 6, "tradeindia-1399": 7,
  "eventbrite-sands": 8, "eventbrite-suntec": 9, "expofp-expo": 10, "expofp-suntec": 11,
  "mato-expo": 12, "innovative-expo": 13, visitsingapore: 14, saceos: 15,
};
export function nextScheduledImport(source: string, now: number): number | null {
  if (!Number.isFinite(now)) return null;
  const main = ["luma", "eventbrite", "meetup"].includes(source);
  const minute = source === "mice" ? 0 : MICE_MINUTES[source];
  if (!main && minute === undefined) return null;
  const date = new Date(now);
  for (let day = 0; day <= 7; day++) {
    const candidate = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() + day, 23, main ? 0 : minute);
    if (candidate > now && (main || new Date(candidate).getUTCDay() === 5)) return candidate;
  }
  return null;
}
export function importCountdown(target: number, now: number): string {
  const seconds = Math.max(0, Math.ceil((target - now) / 1000));
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor(seconds % 86400 / 3600);
  const minutes = Math.floor(seconds % 3600 / 60);
  const tail = `${String(minutes).padStart(2, "0")}m ${String(seconds % 60).padStart(2, "0")}s`;
  return `${days ? `${days}d ` : ""}${hours}h ${tail}`;
}