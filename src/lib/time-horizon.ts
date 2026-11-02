const SGT = 8 * 3600_000;
export const LIVE_SOON_MS = 3 * 3600_000;

/** "live" while running, "soon" if it starts within 3h; date-only listings never pulse. */
export function liveState(e: { start_time: string; end_time: string | null; date_only?: boolean }, now: number): "live" | "soon" | null {
  if (e.date_only) return null;
  const start = Date.parse(e.start_time);
  if (!Number.isFinite(start)) return null;
  const end = e.end_time ? Date.parse(e.end_time) : start + 2 * 3600_000;
  if (start <= now && now < end) return "live";
  if (start > now && start - now <= LIVE_SOON_MS) return "soon";
  return null;
}

export type SkyPhase = "dawn" | "day" | "twilight" | "night";
/** Singapore-hour phase: dawn 5–8, day 8–17, twilight 17–20, night otherwise. */
export function skyPhase(now: number): SkyPhase {
  const h = new Date(now + SGT).getUTCHours();
  if (h >= 5 && h < 8) return "dawn";
  if (h >= 8 && h < 17) return "day";
  if (h >= 17 && h < 20) return "twilight";
  return "night";
}

/** Singapore calendar day (YYYY-MM-DD) used for date ribbons. */
export function sgDay(iso: string) {
  return new Date(Date.parse(iso) + SGT).toISOString().slice(0, 10);
}
