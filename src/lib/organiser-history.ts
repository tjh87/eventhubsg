import { analyticsEvents, audienceStats, eventEndMs, eventVenueKey, type AnalyticsEvent } from "./analytics";

type HistoryEvent = Pick<AnalyticsEvent, "id" | "title" | "host_name" | "venue_name" | "address" | "start_time" | "end_time"> & { date_only?: boolean };
const normalize = (value: string) => value.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

export function organiserKey(name: string | null): string | null {
  const key = normalize(name ?? "");
  return !key || /^(?:promoted|unknown|tba|tbd|organizer|organiser|host)$/.test(key) ? null : key;
}

/** Strip edition markers, cadence and calendar suffixes, not the event's subject. */
export function seriesTitleKey(title: string): string | null {
  const key = normalize(title
    .replace(/#\s*\d+\b/g, " ")
    .replace(/\b(?:edition|episode|session|vol(?:ume)?|part)\s*[.:#-]?\s*\d+\b/gi, " ")
    .replace(/\b\d+(?:st|nd|rd|th)\s+edition\b/gi, " ")
    .replace(/\b(?:monthly|weekly|annual|annually)\b/gi, " ")
    .replace(/\b(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)(?:\s*[-–]\s*(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec))?(?:\s+\d{1,2})?(?:\s*,?\s*20\d{2})?\b/gi, " ")
    .replace(/\b20\d{2}\b/g, " "));
  return key.length >= 6 && key.split(" ").length >= 2 ? key : null;
}

function seriesKey(event: HistoryEvent): string | null {
  const host = organiserKey(event.host_name);
  const venue = eventVenueKey(event);
  const title = seriesTitleKey(event.title);
  return host && venue !== "unannounced" && venue && title ? `${host}|${venue}|${title}` : null;
}

export function organiserHistory(event: HistoryEvent, archive: AnalyticsEvent[], now: number) {
  const host = organiserKey(event.host_name);
  const rows = analyticsEvents(archive);
  const past = rows.filter((row) => Number.isFinite(Date.parse(row.start_time)) && eventEndMs(row) <= now && row.id !== event.id);
  const history = host ? past.filter((row) => organiserKey(row.host_name) === host).sort((a, b) => Date.parse(b.start_time) - Date.parse(a.start_time)) : [];
  const groups = new Map<string, number>();
  for (const row of history) {
    const key = seriesKey(row);
    if (key) groups.set(key, (groups.get(key) ?? 0) + 1);
  }
  const recurring = history.filter((row) => (groups.get(seriesKey(row) ?? "") ?? 0) >= 2).length;
  const key = seriesKey(event);
  const editions = key ? past.filter((row) => seriesKey(row) === key && Date.parse(row.start_time) < Date.parse(event.start_time)).sort((a, b) => Date.parse(b.start_time) - Date.parse(a.start_time)) : [];
  return { hostKnown: !!host, history, audience: audienceStats(history), repeatRate: history.length ? recurring / history.length * 100 : null, editions, seriesTitle: editions.length ? seriesTitleKey(event.title) : null };
}