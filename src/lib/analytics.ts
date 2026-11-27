import type { EventRow } from "./events";
import { miceTitleKey } from "./mice";
import { exactRsvpCount } from "./rsvp-counts";

export type AnalyticsEvent = Omit<EventRow, "category" | "primary_source"> & {
  category: EventRow["category"] | "Other";
  primary_source: EventRow["primary_source"] | "mice";
  date_only?: boolean;
};

export type TimeWindow = "all" | "upcoming" | "past" | "7d" | "14d" | "30d";
export type ChartType = "bar_v" | "bar_h" | "pie" | "donut" | "line" | "table";
export type PanelId = "source_platforms" | "domain_breakdown" | "time_slots" | "peak_days" | "ticket_access" | "top_venues" | "event_format" | "crowd_tiers" | "weekly_momentum" | "by_month" | "by_week";
export interface DataPoint { id: string; label: string; value: number; secondaryValue: number; percentage: number; color: string; eventIds: string[]; tooltip?: string; }
export interface PanelConfig { id: PanelId; title: string; chartType: ChartType; availableTypes: ChartType[]; }
export const PANELS: PanelConfig[] = [
  { id: "source_platforms", title: "Ingestion platforms", chartType: "donut", availableTypes: ["donut", "pie", "bar_h", "bar_v", "table"] },
  { id: "domain_breakdown", title: "Tech domain categories", chartType: "donut", availableTypes: ["donut", "pie", "bar_h", "bar_v", "table"] },
  { id: "time_slots", title: "Networking windows", chartType: "bar_h", availableTypes: ["bar_h", "bar_v", "donut", "table"] },
  { id: "peak_days", title: "Day of week velocity", chartType: "bar_v", availableTypes: ["bar_v", "bar_h", "line", "table"] },
  { id: "ticket_access", title: "Access & ticket dynamics", chartType: "donut", availableTypes: ["donut", "pie", "bar_h", "table"] },
  { id: "top_venues", title: "Top venues", chartType: "bar_h", availableTypes: ["bar_h", "bar_v", "table"] },
  { id: "event_format", title: "Event format", chartType: "donut", availableTypes: ["donut", "pie", "bar_h", "table"] },
  { id: "crowd_tiers", title: "Audience scale tiers", chartType: "bar_v", availableTypes: ["bar_v", "bar_h", "donut", "table"] },
  { id: "weekly_momentum", title: "Upcoming calendar momentum", chartType: "line", availableTypes: ["line", "bar_v", "table"] },
  { id: "by_month", title: "Events by month", chartType: "bar_v", availableTypes: ["bar_v", "line", "bar_h", "table"] },
  { id: "by_week", title: "Events by week", chartType: "bar_v", availableTypes: ["bar_v", "line", "bar_h", "table"] },
];

export function eventEndMs(e: Pick<AnalyticsEvent, "start_time" | "end_time" | "date_only">): number {
  const start = Date.parse(e.start_time);
  const end = e.end_time ? Date.parse(e.end_time) : NaN;
  return Number.isFinite(end) ? end : start + (e.date_only ? 86400_000 : 2.5 * 3600_000);
}
export function isActiveEvent(e: Pick<AnalyticsEvent, "start_time" | "end_time" | "date_only">, now: number): boolean {
  return Number.isFinite(Date.parse(e.start_time)) && eventEndMs(e) > now;
}
export function filterTimeWindow(events: AnalyticsEvent[], window: TimeWindow, now: number): AnalyticsEvent[] {
  return events.filter((e) => {
    if (window === "all") return true;
    const start = Date.parse(e.start_time);
    if (!Number.isFinite(start)) return false;
    if (window === "upcoming") return isActiveEvent(e, now);
    if (window === "past") return !isActiveEvent(e, now);
    return start >= now && start <= now + Number.parseInt(window) * 86400_000;
  });
}
function singaporeDate(iso: string): Date { return new Date(Date.parse(iso) + 8 * 3600_000); }
/** Singapore calendar month key, e.g. "2026-10"; null when the start is unannounced. */
export function monthKey(iso: string): string | null {
  if (!Number.isFinite(Date.parse(iso))) return null;
  return singaporeDate(iso).toISOString().slice(0, 7);
}
/** Singapore week key = the Monday (SGT) of the event's week, e.g. "2026-10-26". */
export function weekKey(iso: string): string | null {
  if (!Number.isFinite(Date.parse(iso))) return null;
  const d = singaporeDate(iso);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const monthLabel = (key: string) => `${MONTHS[Number(key.slice(5, 7)) - 1]} ${key.slice(0, 4)}`;
const weekLabel = (key: string) => `${Number(key.slice(8, 10))} ${MONTHS[Number(key.slice(5, 7)) - 1]}`;
export function timeSlot(iso: string): string {
  if (!Number.isFinite(Date.parse(iso))) return "unknown";
  const d = singaporeDate(iso);
  const minutes = d.getUTCHours() * 60 + d.getUTCMinutes();
  if (minutes < 480) return "early";
  if (minutes < 720) return "morning";
  if (minutes < 1020) return "afternoon";
  if (minutes < 1230) return "evening";
  return "night";
}
export function crowdTier(count: number | null | undefined): string {
  if (count == null || !Number.isFinite(count) || count < 0) return "unknown";
  return count >= 200 ? "mega" : count >= 100 ? "large" : count >= 50 ? "medium" : "intimate";
}
export function ticketAccess(e: Pick<EventRow, "ticket_price" | "is_approval_required">): string {
  const price = e.ticket_price?.trim().toLowerCase() ?? "";
  const amounts = [...price.matchAll(/(?:\$|sgd\s*|usd\s*|s\$)\s*(\d+(?:\.\d+)?)|(\d+(?:\.\d+)?)\s*(?:sgd|usd|dollars)\b/g)].map((match) => Number(match[1] ?? match[2]));
  if (/^\d+(?:\.\d+)?$/.test(price)) amounts.push(Number(price));
  if (amounts.some((n) => n > 0)) return "paid";
  const free = /\bfree\b/.test(price) || (amounts.length > 0 && amounts.every((n) => n === 0));
  if (e.is_approval_required) return free ? "approval" : "approval_unknown";
  return free ? "free" : "unknown";
}
const COLORS = ["var(--analytics-tech)", "var(--analytics-ai)", "var(--analytics-finance)", "var(--analytics-eventbrite)", "var(--analytics-luma)", "var(--analytics-meetup)", "var(--muted-foreground)"];
type FormatFields = Pick<EventRow, "venue_name" | "address"> & Partial<Pick<EventRow, "tags" | "description" | "summary">>;
export type EventFormat = "in-person" | "online" | "hybrid" | "unknown";
const ONLINE_LOCATION = /\b(?:online|virtual|zoom|google\s+meet|livestream|live\s+stream|webinar|microsoft\s+teams)\b|(?:zoom\.us|meet\.google\.com|teams\.microsoft\.com)/i;
function publishedVenue(e: Pick<EventRow, "venue_name" | "address">): string | null {
  for (const value of [e.venue_name, e.address]) {
    const location = value ? normalizeVenueName(value) : "";
    if (location && !ONLINE_LOCATION.test(location) && !/^(?:singapore|sg|tba|tbd|n\/?a|unknown|venue (?:unannounced|tba)|not (?:listed|announced))$/i.test(location)
      && !/\b(?:tba|tbd|private|undisclosed|unspecified|unannounced|upon registration|not (?:listed|announced))\b/i.test(location)) return location;
  }
  return null;
}
export function normalizeVenueName(value: string): string {
  const clean = value.trim().replace(/\s+/g, " ");
  if (/\bgoogle developer space\b/i.test(clean)) return "Google Developer Space";
  if (/\blorong ai\b/i.test(clean) && /\bone[- ]north\b/i.test(clean)) return "Lorong AI (One-North)";
  if (/\b(?:aws|amazon web services)\b/i.test(clean) && /\bcapital square\b/i.test(clean)) return "AWS Office (Capital Square)";
  return clean.replace(/(?:[\s,;/]+Singapore(?:\s+\d{6})?)+[\s,;/.]*$/i, "").replace(/[,\s]+\d{6}[\s,;.]*$/, "").trim();
}
export function rawVenueLabel(e: Pick<EventRow, "venue_name" | "address">): string {
  return [...new Set([e.venue_name, e.address].filter((v): v is string => Boolean(v?.trim())))].join(" · ");
}
/** Location/format metadata takes precedence over incidental topic mentions in prose. */
export function eventFormat(e: FormatFields): EventFormat {
  const metadata = [e.venue_name, e.address, ...(e.tags ?? [])].filter(Boolean).join(" ");
  const prose = [e.summary, e.description].filter(Boolean).join(" ");
  const hybrid = /\bhybrid\b/i.test(metadata) || /\b(?:hybrid\s+(?:event|format|attendance)|(?:attend|join|participate)\b[^.!?\n]{0,70}\b(?:in[- ]person\s+(?:and|or)\s+online|online\s+(?:and|or)\s+in[- ]person))\b/i.test(prose);
  if (hybrid) return "hybrid";
  if (ONLINE_LOCATION.test([e.venue_name, e.address].filter(Boolean).join(" ")) || (e.tags ?? []).some((tag) => /^(?:online|virtual|zoom|google meet|livestream|webinar|online event|virtual event)$/i.test(tag.trim()))) return "online";
  if (publishedVenue(e)) return "in-person";
  if (/\b(?:held|hosted|attend|join|takes place)\b[^.!?\n]{0,40}\b(?:online|virtually|on zoom|via zoom|on google meet|via google meet|via livestream)\b/i.test(prose)) return "online";
  return "unknown";
}
export function eventVenue(e: FormatFields): string | null {
  return eventFormat(e) === "online" ? null : publishedVenue(e);
}
export function eventVenueKey(e: FormatFields): string | null {
  return eventVenue(e)?.toLocaleLowerCase("en-SG") ?? null;
}
export const VENUE_CLUSTERS = [
  { id: "one_north", label: "One-North / Buona Vista" },
  { id: "downtown", label: "Downtown / CBD / Marina Bay" },
  { id: "city_hall", label: "City Hall / Bugis" },
  { id: "kent_ridge", label: "Kent Ridge / Science Park" },
  { id: "east", label: "East / Changi" },
  { id: "other", label: "Other / Unclassified" },
] as const;
export type VenueCluster = typeof VENUE_CLUSTERS[number]["id"];
function addressCluster(value: string): VenueCluster | null {
  if (/\b(?:one[- ]north|buona vista|launchpad|fusionopolis|biopolis|lorong ai|ayer rajah)\b/i.test(value)) return "one_north";
  if (/\b(?:kent ridge|science park|pasir panjang|national university of singapore|nus|kent ridge crescent)\b/i.test(value)) return "kent_ridge";
  if (/\b(?:suntec|smu|singapore management university|national design centre|city hall|bugis|bras basah|middle road|temasek boulevard)\b/i.test(value)) return "city_hall";
  if (/\b(?:singapore expo|changi|expo convention|somapah|upper changi|expo drive)\b/i.test(value)) return "east";
  if (/\b(?:mbs|marina bay|sands expo|raffles place|tanjong pagar|cbd|capital square|cecil street|cecil st|shenton way|bayfront)\b/i.test(value)) return "downtown";
  return null;
}
/** Use raw location evidence, not event topics; specific addresses outrank brand defaults. */
export function eventVenueCluster(e: FormatFields): VenueCluster | null {
  if (!eventVenueKey(e)) return null;
  return addressCluster(e.address ?? "") ?? addressCluster(e.venue_name ?? "")
    ?? (/\bgoogle developer space\b/i.test(e.venue_name ?? "") ? "kent_ridge" : /\bwework\b/i.test(e.venue_name ?? "") ? "downtown" : "other");
}
export function venueClusterPoints(rows: AnalyticsEvent[]): DataPoint[] {
  const physical = analyticsEvents(rows).filter((e) => eventVenueKey(e) !== null);
  return group(physical, [...VENUE_CLUSTERS], (e) => eventVenueCluster(e) ?? "other");
}
/** Unknown locations remain drillable; online-only events are not private physical venues. */
export function venueCoverage(rows: AnalyticsEvent[]) {
  const eligible = analyticsEvents(rows).filter((e) => eventFormat(e) !== "online");
  const announced = eligible.filter((e) => eventVenueKey(e) !== null);
  const unannounced = eligible.filter((e) => eventVenueKey(e) === null);
  const total = eligible.length;
  const percentage = total ? announced.length / total * 100 : 0;
  const point: DataPoint = { id: "unannounced", label: "Venue unannounced", value: unannounced.length, secondaryValue: audienceStats(unannounced).total, percentage: total ? unannounced.length / total * 100 : 0, color: "var(--muted-foreground)", eventIds: unannounced.map((e) => e.id) };
  return { total, announced: announced.length, percentage, unannounced: point };
}
export function filterAnalyticsDateRange(events: AnalyticsEvent[], range?: { from: string; to: string }): AnalyticsEvent[] {
  if (!range?.from && !range?.to) return events;
  return events.filter((e) => {
    if (!Number.isFinite(Date.parse(e.start_time))) return false;
    const day = singaporeDate(e.start_time).toISOString().slice(0, 10);
    return (!range.from || day >= range.from) && (!range.to || day <= range.to);
  });
}
export const ANALYTICS_SOURCES = ["luma", "meetup", "eventbrite", "mice"] as const;
export function eventSources(e: Pick<AnalyticsEvent, "primary_source" | "additional_links">): AnalyticsEvent["primary_source"][] {
  return ANALYTICS_SOURCES.filter((source) => source === e.primary_source || /^https?:\/\//i.test(e.additional_links?.[source] ?? ""));
}
/** Existing imports store missing RSVPs as zero, so zero is not verified coverage. */
export function reportedRsvps(e: Pick<EventRow, "rsvp_count">): number | null {
  const count = exactRsvpCount(e.rsvp_count);
  return count !== undefined && count > 0 ? count : null;
}
export function audienceStats(events: AnalyticsEvent[]) {
  const counts = events.map(reportedRsvps).filter((count): count is number => count !== null);
  const total = counts.reduce((sum, count) => sum + count, 0);
  return { total, reported: counts.length, average: counts.length ? total / counts.length : null };
}
/** Preserve cross-source evidence instead of discarding duplicate archive rows. */
export function analyticsEvents(rows: AnalyticsEvent[]): AnalyticsEvent[] {
  const unique = new Map<string, AnalyticsEvent>();
  const ids = new Set<string>();
  for (const row of rows) {
    if (row.city !== "Singapore" || ids.has(row.id)) continue;
    ids.add(row.id);
    const day = Number.isFinite(Date.parse(row.start_time)) ? singaporeDate(row.start_time).toISOString().slice(0, 10) : row.id;
    const title = miceTitleKey(row.title);
    const key = `${title || row.id}|${day}`;
    const old = unique.get(key);
    if (!old) { unique.set(key, { ...row, additional_links: { ...row.additional_links } }); continue; }
    const merged = { ...old, additional_links: { ...row.additional_links, ...old.additional_links, [row.primary_source]: row.source_url, [old.primary_source]: old.source_url },
      rsvp_count: Math.max(reportedRsvps(old) ?? 0, reportedRsvps(row) ?? 0),
      date_only: Boolean(old.date_only && row.date_only) };
    for (const field of ["venue_name", "address", "ticket_price", "end_time", "image_url"] as const) {
      if (!merged[field]?.trim()) merged[field] = row[field];
    }
    if (!eventVenue(old) && eventVenue(row)) { merged.venue_name = row.venue_name; merged.address = row.address; }
    merged.is_approval_required = old.is_approval_required || row.is_approval_required;
    unique.set(key, merged);
  }
  return [...unique.values()];
}
type ScopeValue<T> = T | readonly T[] | null | undefined;
function scopeList<T>(value: ScopeValue<T>): readonly T[] {
  if (value == null) return [];
  return (Array.isArray(value) ? value : [value]) as readonly T[];
}
/** Multiple selections within a dimension are OR'ed; dimensions are AND'ed. */
export function filterAnalyticsScope(events: AnalyticsEvent[], scope: { window: TimeWindow; now: number; category?: ScopeValue<string>; source?: ScopeValue<string>; venue?: ScopeValue<string>; cluster?: ScopeValue<VenueCluster> }): AnalyticsEvent[] {
  const categories = scopeList(scope.category);
  const sources = scopeList(scope.source);
  const venues = scopeList(scope.venue);
  const clusters = scopeList(scope.cluster);
  return filterTimeWindow(events, scope.window, scope.now).filter((e) => (!categories.length || categories.includes(e.category))
    && (!sources.length || eventSources(e).some((source) => sources.includes(source))) && (!venues.length || venues.includes(eventVenueKey(e) ?? ""))
    && (!clusters.length || clusters.includes(eventVenueCluster(e) as VenueCluster)));
}
type Bucket = { id: string; label: string; color?: string };
function group(events: AnalyticsEvent[], buckets: Bucket[], key: (e: AnalyticsEvent) => string): DataPoint[] {
  const total = events.length;
  return buckets.map((bucket, i) => {
    const matches = events.filter((e) => key(e) === bucket.id);
    return { ...bucket, value: matches.length, secondaryValue: audienceStats(matches).total,
      percentage: total ? matches.length / total * 100 : 0, color: bucket.color ?? COLORS[i % COLORS.length] ?? "var(--primary)", eventIds: matches.map((e) => e.id) };
  });
}
export function analyticsPanels(events: AnalyticsEvent[], now: number): Record<PanelId, DataPoint[]> {
  events = analyticsEvents(events);
  const venues = new Map<string, { label: string; count: number }>();
  for (const e of events) {
    const id = eventVenueKey(e); const label = eventVenue(e);
    if (!id || !label) continue;
    const existing = venues.get(id);
    venues.set(id, { label: existing?.label ?? label, count: (existing?.count ?? 0) + 1 });
  }
  const venueBuckets = [...venues].sort((a, b) => b[1].count - a[1].count || a[0].localeCompare(b[0])).slice(0, 6).map(([id, v]) => ({ id, label: v.label }));
  const date = singaporeDate(new Date(now).toISOString());
  const monday = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
  const momentumEvents = events.filter((e) => Date.parse(e.start_time) >= now);
  const monthKeys = [...new Set(events.map((e) => monthKey(e.start_time)).filter((k): k is string => k !== null))].sort();
  const weekKeys = [...new Set(events.map((e) => weekKey(e.start_time)).filter((k): k is string => k !== null))].sort();
  const undated = events.some((e) => !Number.isFinite(Date.parse(e.start_time)));
  return {
    source_platforms: group(events, [
      ...ANALYTICS_SOURCES.map((id) => ({ id, label: id === "luma" ? "Luma only" : id === "meetup" ? "Meetup only" : id === "mice" ? "MICE only" : "Eventbrite only", color: id === "mice" ? "var(--primary)" : `var(--analytics-${id})` })),
      ...[...new Set(events.map((e) => eventSources(e).join("+")))].filter((id) => id.includes("+")).map((id) => ({ id, label: id.split("+").map((source) => source === "luma" ? "Luma" : source === "meetup" ? "Meetup" : source === "mice" ? "MICE" : "Eventbrite").join(" + ") })),
      ...(events.some((e) => !eventSources(e).length) ? [{ id: "unknown", label: "Source unannounced" }] : []),
    ], (e) => eventSources(e).join("+") || "unknown"),
    domain_breakdown: group(events, [
      { id: "AI", label: "AI / Machine Learning", color: "var(--analytics-ai)" },
      { id: "Tech", label: "Tech / Engineering", color: "var(--analytics-tech)" },
      { id: "Finance", label: "Finance / Fintech", color: "var(--analytics-finance)" },
      ...(events.some((e) => !["AI", "Tech", "Finance"].includes(e.category)) ? [{ id: "unknown", label: "Not classified" }] : []),
    ], (e) => ["AI", "Tech", "Finance"].includes(e.category) ? e.category : "unknown"),
    time_slots: group(events, [{ id: "morning", label: "Morning · 08–12" }, { id: "afternoon", label: "Afternoon · 12–17" }, { id: "evening", label: "Evening · 17–20:30" }, { id: "night", label: "Night · 20:30–24" }, { id: "early", label: "Early · 00–08" }, ...(events.some((e) => e.date_only || !Number.isFinite(Date.parse(e.start_time))) ? [{ id: "unknown", label: "Time unannounced / date only" }] : [])], (e) => e.date_only ? "unknown" : timeSlot(e.start_time)),
    peak_days: group(events, [...["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"].map((label, i) => ({ id: String(i), label })), ...(events.some((e) => !Number.isFinite(Date.parse(e.start_time))) ? [{ id: "unknown", label: "Start unannounced" }] : [])], (e) => Number.isFinite(Date.parse(e.start_time)) ? String((singaporeDate(e.start_time).getUTCDay() + 6) % 7) : "unknown"),
    ticket_access: group(events, [{ id: "free", label: "Free open RSVP" }, { id: "approval", label: "Free · host approval" }, { id: "paid", label: "Paid / ticketed" }, { id: "approval_unknown", label: "Approval · price unknown" }, { id: "unknown", label: "Price unannounced" }], ticketAccess),
    top_venues: group(events.filter((e) => eventVenueKey(e) !== null), venueBuckets, (e) => eventVenueKey(e) ?? "").map((point) => ({ ...point, tooltip: [...new Set(events.filter((e) => point.eventIds.includes(e.id)).map(rawVenueLabel))].join("\n") })),
    event_format: group(events, [{ id: "in-person", label: "In-person" }, { id: "online", label: "Online" }, { id: "hybrid", label: "Hybrid" }, ...(events.some((e) => eventFormat(e) === "unknown") ? [{ id: "unknown", label: "Format unannounced" }] : [])], eventFormat),
    crowd_tiers: group(events, [{ id: "intimate", label: "Intimate · <50" }, { id: "medium", label: "Medium · 50–99" }, { id: "large", label: "Large · 100–199" }, { id: "mega", label: "Mega · 200+" }, { id: "unknown", label: "Not reported / zero unverified" }], (e) => crowdTier(reportedRsvps(e))),
    weekly_momentum: group(momentumEvents, ["This week", "Next week", "Week 3", "Week 4+"].map((label, i) => ({ id: String(i), label })), (e) => String(Math.min(3, Math.floor((singaporeDate(e.start_time).getTime() - monday) / (7 * 86400_000))))),
    by_month: group(events, [...monthKeys.map((k) => ({ id: k, label: monthLabel(k) })), ...(undated ? [{ id: "unknown", label: "Start unannounced" }] : [])], (e) => monthKey(e.start_time) ?? "unknown"),
    by_week: group(events, [...weekKeys.map((k) => ({ id: k, label: weekLabel(k) })), ...(undated ? [{ id: "unknown", label: "Start unannounced" }] : [])], (e) => weekKey(e.start_time) ?? "unknown"),
  };
}