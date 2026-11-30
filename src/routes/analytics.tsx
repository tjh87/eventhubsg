import { ExternalEventLink } from "@/components/ExternalEventLink";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, BarChart3, ChartBar, CircleDot, PieChart, LineChart, Table2, Maximize2, Minimize2, Columns2, Columns3, RotateCcw, X, ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AnalyticsChart } from "@/components/AnalyticsChart";
import { HelpHint } from "@/components/HelpHint";
import { analyticsQuery } from "@/lib/analytics-query";
import { getAnalyticsVersion } from "@/lib/status.functions";
import { PANELS, VENUE_CLUSTERS, venueClusterPoints, analyticsPanels, filterAnalyticsScope, filterAnalyticsDateRange, venueCoverage, rawVenueLabel, audienceStats, reportedRsvps, eventSources, isActiveEvent, eventVenue, eventVenueKey, type VenueCluster, type ChartType, type DataPoint, type PanelId, type TimeWindow, type AnalyticsEvent } from "@/lib/analytics";
import { CATEGORY_LABEL, SOURCE_LABEL } from "@/lib/events";
import { useNow } from "@/components/Countdown";
import { cn } from "@/lib/utils";
import logo from "@/assets/event-hub-sg-mark-transparent.png";
import { AnalyticsMark, ClusterMark } from "@/components/Marks";

export const Route = createFileRoute("/analytics")({
  head: () => ({ meta: [
    { title: "Analytics Studio — Event Hub SG" },
    { name: "description", content: "Explore Singapore technology events, community RSVPs, venues, platforms and historical trends in Event Hub SG's analytics studio." },
    { property: "og:title", content: "Event Hub SG — Singapore Events Analytics Studio" },
    { property: "og:description", content: "Singapore event intelligence across AI, engineering and finance: event formats, physical venues and historical trends." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
  ] }),
  loader: ({ context }) => context.queryClient.ensureQueryData(analyticsQuery),
  component: AnalyticsStudio,
});
const MODES = { bar_v: { label: "Vertical bars", icon: BarChart3 }, bar_h: { label: "Horizontal bars", icon: ChartBar }, pie: { label: "Pie", icon: PieChart }, donut: { label: "Donut", icon: CircleDot }, line: { label: "Line", icon: LineChart }, table: { label: "Data table", icon: Table2 } };
type Category = AnalyticsEvent["category"];
type Source = AnalyticsEvent["primary_source"];
const initialModes = () => Object.fromEntries(PANELS.map((p) => [p.id, p.chartType])) as Record<PanelId, ChartType>;
const PANEL_HINTS: Record<PanelId, string> = {
  source_platforms: "All published source links, grouped into exclusive platform combinations. Merged events count once; source filters include linked platforms.",
  domain_breakdown: "Events by AI, engineering or finance category. Select a category to filter.",
  time_slots: "Events grouped by start time in Singapore. Select a window to see its events.",
  peak_days: "Event starts by weekday in Singapore, not import activity.",
  ticket_access: "Published ticket prices and approval requirements. Unannounced prices are not assumed free.",
  top_venues: "Shares use all announced physical-location events, not just the top six. Coverage excludes online-only events; private/TBA includes missing locations.",
  event_format: "Published attendance format: in-person, online or hybrid. Percentages use all events in this panel's date range; missing formats remain unannounced.",
  crowd_tiers: "Groups use available source-reported RSVPs, not attendance or ticket sales. Stored zeroes cannot distinguish missing data from reported zero.",
  weekly_momentum: "Future event starts by Singapore calendar week. Week 4+ includes all later weeks.",
  by_month: "Event starts grouped by Singapore calendar month. Use the date range to focus on a period.",
  by_week: "Event starts grouped by Singapore week, Monday to Sunday. Use the date range to focus on a period.",
};
const WINDOW_HINTS: Record<TimeWindow, string> = {
  all: "All retained records, including ended events.",
  upcoming: "Events that have not ended, including those in progress. Missing timed ends use 2.5 hours; date-only events last through their published day.",
  past: "Ended events retained for analysis. Missing timed ends use 2.5 hours; date-only events last through their published day.",
  "7d": "Event starts within the next 7 × 24 hours; displayed in Singapore time.",
  "14d": "Event starts within the next 14 × 24 hours; displayed in Singapore time.",
  "30d": "Event starts within the next 30 × 24 hours; displayed in Singapore time.",
};

function AnalyticsStudio() {
  const { data: events, isFetching, refetch } = useSuspenseQuery({ ...analyticsQuery, refetchInterval: 180_000 });
  const queryClient = useQueryClient();
  // Reload the archive as soon as any import (main or MICE) finishes.
  const { data: importVersion } = useQuery({ queryKey: ["analytics-version"], queryFn: () => getAnalyticsVersion(), refetchInterval: 20_000 });
  const seenVersion = useRef<string | null>(null);
  useEffect(() => {
    if (!importVersion) return;
    if (seenVersion.current === null) { seenVersion.current = importVersion; return; }
    if (seenVersion.current !== importVersion) {
      seenVersion.current = importVersion;
      queryClient.invalidateQueries({ queryKey: analyticsQuery.queryKey });
    }
  }, [importVersion, queryClient]);
  const now = useNow();
  const [window, setWindow] = useState<TimeWindow>("all");
  const [columns, setColumns] = useState<2 | 3>(3);
  const [modes, setModes] = useState(initialModes);
  const [maximized, setMaximized] = useState<PanelId | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [sources, setSources] = useState<Source[]>([]);
  const [venues, setVenues] = useState<string[]>([]);
  const [venueView, setVenueView] = useState<"venues" | "clusters">("venues");
  const [clusters, setClusters] = useState<VenueCluster[]>([]);
  const [selection, setSelection] = useState<{ panel: PanelId; point: DataPoint } | null>(null);
  const filtered = useMemo(() => filterAnalyticsScope(events, { window, now, category: categories, source: sources, venue: venues, cluster: clusters }), [events, window, now, categories, sources, venues, clusters]);
  const [ranges, setRanges] = useState<Partial<Record<PanelId, { from: string; to: string }>>>({});
  const venueScope = useMemo(() => filterAnalyticsDateRange(filterAnalyticsScope(events, { window, now, category: categories, source: sources }), ranges.top_venues), [events, window, now, categories, sources, ranges.top_venues]);
  const coverage = useMemo(() => venueCoverage(venueScope), [venueScope]);
  const datasets = useMemo(() => {
    return Object.fromEntries(PANELS.map((panel) => {
      const range = ranges[panel.id];
      const scoped = panel.id === "top_venues" ? venueScope : filterAnalyticsDateRange(filtered, range);
      return [panel.id, panel.id === "top_venues" && venueView === "clusters" ? venueClusterPoints(scoped) : analyticsPanels(scoped, now)[panel.id]];
    })) as Record<PanelId, DataPoint[]>;
  }, [filtered, ranges, now, venueScope, venueView]);
  const active = events.filter((e) => isActiveEvent(e, now)).length;
  const past = events.filter((e) => Number.isFinite(Date.parse(e.start_time)) && !isActiveEvent(e, now)).length;
  const audience = audienceStats(filtered);
  const selectedIds = selection ? new Set(selection.panel === "top_venues" && selection.point.id === "unannounced" ? coverage.unannounced.eventIds : datasets[selection.panel].find((p) => p.id === selection.point.id)?.eventIds ?? []) : null;
  const listing = filtered.filter((e) => !selectedIds || selectedIds.has(e.id)).sort((a, b) => Date.parse(a.start_time) - Date.parse(b.start_time));
  const venueLabel = (key: string) => events.map(eventVenue).find((label) => label?.toLocaleLowerCase("en-SG") === key) ?? key;
  function toggle<T>(list: T[], value: T): T[] {
    return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
  }
  function select(panel: PanelId, point: DataPoint) {
    if (panel === "domain_breakdown" && ["AI", "Tech", "Finance"].includes(point.id)) { setCategories((old) => toggle(old, point.id as Category)); setSelection(null); }
    else if (panel === "top_venues") {
      // A second click on a picked venue or district removes that filter again, so the
      // highlight and the filtered dashboard never disagree.
      if (point.id === "unannounced") { setSelection((old) => old?.panel === panel && old.point.id === point.id ? null : { panel, point }); return; }
      if (venueView === "clusters") {
        const district = VENUE_CLUSTERS.find((item) => item.id === point.id);
        if (!district) return;
        const adding = !clusters.includes(district.id);
        setClusters((old) => toggle(old, district.id));
        setSelection(adding ? { panel, point } : null);
      } else {
        const adding = !venues.includes(point.id);
        setVenues((old) => toggle(old, point.id));
        setSelection(adding ? { panel, point } : null);
      }
    }
    else setSelection((old) => old?.panel === panel && old.point.id === point.id ? null : { panel, point });
  }
  function preset(type: ChartType | "reset") {
    setModes(Object.fromEntries(PANELS.map((p) => [p.id, type === "reset" ? p.chartType : p.availableTypes.includes(type) ? type : p.chartType])) as Record<PanelId, ChartType>);
  }
  const windows: { id: TimeWindow; label: string }[] = [{ id: "all", label: "All metadata" }, { id: "upcoming", label: `Upcoming (${active})` }, { id: "past", label: `Past (${past})` }, { id: "7d", label: "7d" }, { id: "14d", label: "14d" }, { id: "30d", label: "30d" }];
  return <div className="touch-workspace h-dvh overflow-y-auto bg-background text-foreground">
    <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-2 border-b border-border bg-background/95 px-3 py-2 backdrop-blur sm:px-4">
      <Link to="/" aria-label="Event Hub SG — main events" className="flex min-w-0 items-center gap-3 rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"><img src={logo} alt="Event Hub SG" className="h-10 w-12 shrink-0 object-contain"/><div><div className="text-sm font-semibold">Event Hub SG</div><div className="flex items-center gap-1.5 font-mono text-[10px] uppercase text-muted-foreground"><AnalyticsMark className="size-3 text-primary" />Analytics studio / Singapore</div></div></Link>
      <div className="flex gap-1"><Button variant="ghost" size="icon" aria-label="Refresh analytics" title="Refresh analytics" onClick={() => void refetch()}><RotateCcw className={cn(isFetching && "animate-spin")}/></Button><Button asChild variant="outline" size="sm"><Link to="/"><ArrowLeft/>Events</Link></Button></div>
    </header>
    <main className="mx-auto max-w-[1600px] px-3 py-3 sm:px-4">
      <div className="mb-2 flex flex-wrap items-end justify-between gap-2"><div><div className="mb-0.5 font-mono text-[10px] uppercase text-muted-foreground">Community intelligence · SGT / UTC+8</div><h1 className="text-xl font-semibold">Analytics Studio</h1></div><div className="font-mono text-xs text-muted-foreground">{events.length.toLocaleString()} retained events · {active} active · {past} past{events.length > active + past ? ` · ${events.length - active - past} undated` : ""}</div></div>
      <div className="mb-2 grid grid-cols-2 gap-x-4 gap-y-2 border-y border-border py-2 sm:grid-cols-4">
        {[{ label: "Events in scope", hint: "Unique retained events matching the current time window and filters.", value: filtered.length.toLocaleString() }, { label: "Reported RSVPs", hint: `Available positive RSVP counts for ${audience.reported} of ${filtered.length} events. Not attendance or sales; overlapping source counts are not added.`, value: audience.reported ? audience.total.toLocaleString() : "—" }, { label: "Avg. reported RSVPs", hint: "Average over events with positive reported counts only. Legacy zeroes are unverified, not assumed zero attendance.", value: audience.average?.toFixed(1) ?? "—" }, { label: "Venues in scope", hint: "Distinct published physical locations, excluding online-only events and generic Singapore entries.", value: new Set(filtered.map(eventVenueKey).filter(Boolean)).size.toLocaleString() }].map((kpi) => <div key={kpi.label}><div className="flex items-center gap-1 font-mono text-[10px] uppercase text-muted-foreground">{kpi.label}<HelpHint label={kpi.label}>{kpi.hint}</HelpHint></div><div className="mt-0.5 font-mono text-xl font-medium">{kpi.value}</div></div>)}
      </div>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2"><div className="flex flex-wrap gap-1" aria-label="Time window">{windows.map((w) => <Button key={w.id} size="sm" tooltip={WINDOW_HINTS[w.id]} variant={window === w.id ? "default" : "ghost"} aria-pressed={window === w.id} onClick={() => { setWindow(w.id); setSelection(null); }}>{w.label}</Button>)}</div>
        <div className="flex flex-wrap gap-1"><Button size="icon" variant={columns === 2 ? "secondary" : "ghost"} aria-label="Two columns" title="Two columns" onClick={() => setColumns(2)}><Columns2/></Button><Button size="icon" variant={columns === 3 ? "secondary" : "ghost"} aria-label="Three columns" title="Three columns" onClick={() => setColumns(3)}><Columns3/></Button>
          {(["bar_v", "bar_h", "pie", "donut"] as ChartType[]).map((type) => { const Icon = MODES[type].icon; return <Button key={type} size="icon" variant="ghost" aria-label={`All panels: ${MODES[type].label}`} title={`All panels: ${MODES[type].label}`} onClick={() => preset(type)}><Icon/></Button>; })}
          <Button size="icon" variant="ghost" aria-label="Reset charts" tooltip="Restore default chart types; keep your filters." onClick={() => preset("reset")}><RotateCcw/></Button>
        </div>
      </div>
      <div className="mb-2 flex flex-wrap items-center gap-1 border-b border-border pb-1.5">
        <span className="font-mono text-[9px] uppercase text-muted-foreground">Domain</span>
        {(["AI", "Tech", "Finance", "Other"] as Category[]).map((cat) => <Button key={cat} size="sm" variant={categories.includes(cat) ? "secondary" : "ghost"} onClick={() => { setCategories((old) => toggle(old, cat)); setSelection(null); }} aria-pressed={categories.includes(cat)}>{cat}</Button>)}<span className="mx-2 h-4 border-l border-border"/>
        <span className="font-mono text-[9px] uppercase text-muted-foreground">Source</span>
        {(["luma", "meetup", "eventbrite", "mice"] as Source[]).map((prov) => <Button key={prov} size="sm" variant={sources.includes(prov) ? "secondary" : "ghost"} onClick={() => { setSources((old) => toggle(old, prov)); setSelection(null); }} aria-pressed={sources.includes(prov)}>{SOURCE_LABEL[prov]}</Button>)}
        {(categories.length || sources.length || venues.length || clusters.length || selection) && <Button variant="outline" size="sm" onClick={() => { setCategories([]); setSources([]); setVenues([]); setClusters([]); setSelection(null); }}><X/>Clear filters</Button>}
        {clusters.map((id) => <Button key={id} variant="ghost" size="sm" className="h-6 max-w-full gap-1 px-1.5 font-mono text-xs text-primary" aria-label={`Remove ${VENUE_CLUSTERS.find((item) => item.id === id)?.label ?? id} filter`} onClick={() => { setClusters((old) => old.filter((item) => item !== id)); if (selection?.panel === "top_venues" && selection.point.id === id) setSelection(null); }}><ClusterMark id={id} className="size-3"/><span className="truncate">{VENUE_CLUSTERS.find((item) => item.id === id)?.label}</span><X className="size-3 shrink-0"/></Button>)}
        {venues.map((key) => <Button key={key} variant="ghost" size="sm" className="h-6 max-w-full gap-1 px-1.5 font-mono text-xs text-primary" aria-label={`Remove ${venueLabel(key)} filter`} onClick={() => { setVenues((old) => old.filter((item) => item !== key)); if (selection?.panel === "top_venues" && selection.point.id === key) setSelection(null); }}><span className="truncate">{venueLabel(key)}</span><X className="size-3 shrink-0"/></Button>)}
      </div>
      {maximized && <div className="mb-2 flex items-center justify-between border-b border-border pb-1.5"><span className="text-sm font-semibold">{PANELS.find((p) => p.id === maximized)?.title}</span><Button size="sm" variant="outline" onClick={() => setMaximized(null)}><Minimize2/>All panels</Button></div>}
      <div className={cn("grid gap-2", maximized ? "grid-cols-1" : columns === 3 ? "grid-cols-1 md:grid-cols-2 xl:grid-cols-3" : "grid-cols-1 md:grid-cols-2")}>
        {PANELS.filter((p) => !maximized || p.id === maximized).map((panel, index) => <article key={panel.id} className="min-w-0 rounded-md border border-border bg-card p-2" aria-label={panel.title}>
          <div className="mb-1.5 flex items-start justify-between gap-2"><div className="min-w-0"><div className="font-mono text-[9px] uppercase text-muted-foreground">Dimension {String(PANELS.indexOf(panel) + 1).padStart(2, "0")}</div><div className="flex items-center gap-1"><h2 className="mt-0.5 text-sm font-semibold">{panel.title}</h2><HelpHint label={panel.title}>{PANEL_HINTS[panel.id]}</HelpHint></div></div><Button size="icon" variant="ghost" className="h-7 w-7 shrink-0" title={maximized ? "Restore panels" : `Maximize ${panel.title}`} aria-label={maximized ? "Restore panels" : `Maximize ${panel.title}`} onClick={() => setMaximized(maximized ? null : panel.id)}>{maximized ? <Minimize2/> : <Maximize2/>}</Button></div>
          <div className="mb-1.5 flex flex-wrap gap-1 border-b border-border pb-1">{panel.availableTypes.map((type) => { const Icon = MODES[type].icon; return <Button key={type} variant={modes[panel.id] === type ? "secondary" : "ghost"} size="icon" className="h-7 w-7" aria-label={`${panel.title}: ${MODES[type].label}`} title={MODES[type].label} onClick={() => setModes((old) => ({ ...old, [panel.id]: type }))}><Icon/></Button>; })}</div>
          {panel.id === "top_venues" && <div className="mb-1.5 flex gap-1" role="group" aria-label="Venue grouping">
            {(["venues", "clusters"] as const).map((view) => <Button key={view} size="sm" variant={venueView === view ? "secondary" : "ghost"} aria-pressed={venueView === view} onClick={() => { setVenueView(view); setVenues([]); setClusters([]); if (selection?.panel === "top_venues") setSelection(null); }}>{view === "venues" ? "Venues" : "Clusters"}</Button>)}
            <HelpHint label="Venue clusters">Districts use published venue and address clues. Other / Unclassified contains physical venues without a matching district; missing venues remain unannounced.</HelpHint>
          </div>}
          <div className="mb-1.5 flex flex-wrap items-center gap-1 border-b border-border pb-1 font-mono text-[9px] text-muted-foreground">
            <input type="date" aria-label={`${panel.title} from date`} value={ranges[panel.id]?.from ?? ""} onChange={(ev) => setRanges((old) => ({ ...old, [panel.id]: { from: ev.target.value, to: old[panel.id]?.to ?? "" } }))} className="h-6 w-[7rem] rounded border border-border bg-background px-1 text-[10px] text-foreground"/>
            <span>→</span>
            <input type="date" aria-label={`${panel.title} to date`} value={ranges[panel.id]?.to ?? ""} onChange={(ev) => setRanges((old) => ({ ...old, [panel.id]: { from: old[panel.id]?.from ?? "", to: ev.target.value } }))} className="h-6 w-[7rem] rounded border border-border bg-background px-1 text-[10px] text-foreground"/>
            {(ranges[panel.id]?.from || ranges[panel.id]?.to) && <Button variant="ghost" size="icon" aria-label={`Clear ${panel.title} date range`} onClick={() => setRanges((old) => { const next = { ...old }; delete next[panel.id]; return next; })} className="ml-auto size-6"><X className="size-3"/></Button>}
          </div>
          <AnalyticsChart data={datasets[panel.id]} type={modes[panel.id]} onSelect={(point) => select(panel.id, point)} selected={panel.id === "top_venues"
            ? [...(venueView === "clusters" ? clusters : venues), ...(selection?.panel === "top_venues" && selection.point.id === "unannounced" ? ["unannounced"] : [])]
            : selection?.panel === panel.id ? selection.point.id : undefined} markFor={panel.id === "top_venues" && venueView === "clusters" ? (point) => <ClusterMark id={VENUE_CLUSTERS.some((cluster) => cluster.id === point.id) ? point.id as VenueCluster : null} className="size-3.5 text-primary"/> : undefined}/>
          {panel.id === "top_venues" && <div className="mt-1 flex flex-wrap items-center gap-1 border-t border-border pt-1">
            <span className="max-w-full rounded-full bg-secondary px-2 py-1 font-mono text-[10px] text-secondary-foreground">{coverage.percentage.toFixed(1)}% venues announced ({coverage.announced}/{coverage.total} events) · {coverage.unannounced.percentage.toFixed(1)}% private/TBA</span>
            <HelpHint label="Venue coverage">Coverage excludes online-only events and includes hybrid events. Private/TBA includes all missing physical locations; shares use the panel date range.</HelpHint>
            <Button size="sm" variant={selection?.panel === "top_venues" && selection.point.id === "unannounced" ? "secondary" : "ghost"} aria-pressed={selection?.panel === "top_venues" && selection.point.id === "unannounced"} onClick={() => select("top_venues", coverage.unannounced)}>View unannounced ({coverage.unannounced.value})</Button>
          </div>}
          <div className="mt-1 border-t border-border pt-1 font-mono text-[9px] text-muted-foreground">{panel.id === "weekly_momentum" ? "Scheduled starts · calendar weeks in SGT" : panel.id === "crowd_tiers" ? "Available RSVP figures · zeroes unverified" : panel.id === "source_platforms" ? "All source links · merged events counted once" : `${datasets[panel.id].reduce((n, p) => n + p.value, 0)} events · available reported RSVPs`}</div>
        </article>)}
      </div>
      <section className="mt-3 border-t border-border pt-2" aria-label="Filtered events"><div className="mb-1.5 flex flex-wrap items-center justify-between gap-2"><h2 className="text-base font-semibold">{selection ? selection.point.label : "Events in scope"} <span className="font-mono text-xs text-muted-foreground">/ {listing.length}</span></h2><span className="font-mono text-[10px] uppercase text-muted-foreground">Earliest first · Singapore time</span></div>
        {!listing.length && <p className="py-6 text-center text-sm text-muted-foreground">No events match these filters.</p>}
        <div className="divide-y divide-border">{listing.map((e) => <div key={e.id} className="grid gap-1 py-1.5 sm:grid-cols-[160px_minmax(0,1fr)_auto]"><div className="font-mono text-xs text-muted-foreground">{Number.isFinite(Date.parse(e.start_time)) ? new Date(e.start_time).toLocaleString("en-SG", { timeZone: "Asia/Singapore", day: "numeric", month: "short", year: "numeric", ...(e.date_only ? {} : { hour: "numeric", minute: "2-digit" }) }) : "Start unannounced"}</div><div className="min-w-0"><Button asChild variant="link" className="h-auto max-w-full justify-start whitespace-normal p-0 text-left text-sm">{e.primary_source === "mice" ? <ExternalEventLink href={e.source_url} fallback={e.title}>{e.title}<ArrowUpRight/></ExternalEventLink> : <Link to="/events/$id" params={{ id: e.id }}>{e.title}<ArrowUpRight/></Link>}</Button><div className="mt-1 text-xs text-muted-foreground" title={rawVenueLabel(e)}>{eventVenue(e) || "Venue unannounced"} · {e.category === "Other" ? "Other" : CATEGORY_LABEL[e.category]} · {eventSources(e).map((source) => SOURCE_LABEL[source]).join(" + ") || "Source unannounced"}</div></div><div className="font-mono text-xs text-muted-foreground">{reportedRsvps(e)?.toLocaleString() ?? "—"} reported RSVPs</div></div>)}</div>
      </section>
    </main>
  </div>;
}