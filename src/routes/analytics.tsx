import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { ArrowLeft, BarChart3, ChartBar, CircleDot, PieChart, LineChart, Table2, Maximize2, Minimize2, Columns2, Columns3, RotateCcw, X, ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AnalyticsChart } from "@/components/AnalyticsChart";
import { HelpHint } from "@/components/HelpHint";
import { analyticsQuery } from "@/lib/analytics-query";
import { PANELS, analyticsPanels, filterTimeWindow, isActiveEvent, eventVenue, eventVenueKey, type ChartType, type DataPoint, type PanelId, type TimeWindow } from "@/lib/analytics";
import { CATEGORY_LABEL, SOURCE_LABEL } from "@/lib/events";
import { useNow } from "@/components/Countdown";
import { cn } from "@/lib/utils";
import logo from "@/assets/event-hub-sg-mark-transparent.png";

export const Route = createFileRoute("/analytics")({
  head: () => ({ meta: [
    { title: "Analytics Studio — Event Hub SG" },
    { name: "description", content: "Explore Singapore technology events, community RSVPs, venues, platforms and historical trends in Event Hub SG's analytics studio." },
    { property: "og:title", content: "Event Hub SG — Singapore Events Analytics Studio" },
    { property: "og:description", content: "Singapore event intelligence across AI, engineering and finance: eight interactive analytics views and retained historical metadata." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
  ] }),
  loader: ({ context }) => context.queryClient.ensureQueryData(analyticsQuery),
  component: AnalyticsStudio,
});
const MODES = { bar_v: { label: "Vertical bars", icon: BarChart3 }, bar_h: { label: "Horizontal bars", icon: ChartBar }, pie: { label: "Pie", icon: PieChart }, donut: { label: "Donut", icon: CircleDot }, line: { label: "Line", icon: LineChart }, table: { label: "Data table", icon: Table2 } };
type Category = "AI" | "Tech" | "Finance";
type Source = "luma" | "meetup" | "eventbrite";
const initialModes = () => Object.fromEntries(PANELS.map((p) => [p.id, p.chartType])) as Record<PanelId, ChartType>;
const PANEL_HINTS: Record<PanelId, string> = {
  source_platforms: "Events by primary source. Cross-platform duplicates count once; select a source to filter.",
  domain_breakdown: "Events by AI, engineering or finance category. Select a category to filter.",
  time_slots: "Events grouped by start time in Singapore. Select a window to see its events.",
  peak_days: "Event starts by weekday in Singapore, not import activity.",
  ticket_access: "Published ticket prices and approval requirements. Unannounced prices are not assumed free.",
  top_venues: "The six busiest published locations across all sources in your current scope. Uses addresses when names are missing; merged events count once.",
  crowd_tiers: "Groups use source-reported RSVPs, not verified attendance or ticket sales.",
  weekly_momentum: "Future event starts by Singapore calendar week. Week 4+ includes all later weeks.",
};
const WINDOW_HINTS: Record<TimeWindow, string> = {
  all: "All retained records, including ended events.",
  upcoming: "Events that have not ended, including those in progress.",
  past: "Ended events retained for historical analysis.",
  "7d": "Events starting within the next 7 days.",
  "14d": "Events starting within the next 14 days.",
  "30d": "Events starting within the next 30 days.",
};

function AnalyticsStudio() {
  const { data: events, isFetching, refetch } = useSuspenseQuery({ ...analyticsQuery, refetchInterval: 180_000 });
  const now = useNow();
  const [window, setWindow] = useState<TimeWindow>("all");
  const [columns, setColumns] = useState<2 | 3>(3);
  const [modes, setModes] = useState(initialModes);
  const [maximized, setMaximized] = useState<PanelId | null>(null);
  const [category, setCategory] = useState<Category | null>(null);
  const [source, setSource] = useState<Source | null>(null);
  const [venue, setVenue] = useState<string | null>(null);
  const [selection, setSelection] = useState<{ panel: PanelId; point: DataPoint } | null>(null);
  const windowRows = useMemo(() => filterTimeWindow(events, window, now), [events, window, now]);
  const filtered = useMemo(() => windowRows.filter((e) => (!category || e.category === category) && (!source || e.primary_source === source) && (!venue || eventVenueKey(e) === venue)), [windowRows, category, source, venue]);
  const datasets = useMemo(() => analyticsPanels(filtered, now), [filtered, now]);
  const active = events.filter((e) => isActiveEvent(e, now)).length;
  const rsvps = filtered.reduce((n, e) => n + Math.max(0, e.rsvp_count || 0), 0);
  const selectedIds = selection ? new Set(datasets[selection.panel].find((p) => p.id === selection.point.id)?.eventIds ?? []) : null;
  const listing = filtered.filter((e) => !selectedIds || selectedIds.has(e.id)).sort((a, b) => Date.parse(a.start_time) - Date.parse(b.start_time));
  function select(panel: PanelId, point: DataPoint) {
    if (panel === "domain_breakdown") { setCategory((old) => old === point.id ? null : point.id as Category); setSelection(null); }
    else if (panel === "source_platforms") { setSource((old) => old === point.id ? null : point.id as Source); setSelection(null); }
    else if (panel === "top_venues") { setVenue((old) => old === point.id ? null : point.id); setSelection(null); }
    else setSelection((old) => old?.panel === panel && old.point.id === point.id ? null : { panel, point });
  }
  function preset(type: ChartType | "reset") {
    setModes(Object.fromEntries(PANELS.map((p) => [p.id, type === "reset" ? p.chartType : p.availableTypes.includes(type) ? type : p.chartType])) as Record<PanelId, ChartType>);
  }
  const windows: { id: TimeWindow; label: string }[] = [{ id: "all", label: "All metadata" }, { id: "upcoming", label: `Upcoming (${active})` }, { id: "past", label: `Past (${events.length - active})` }, { id: "7d", label: "7d" }, { id: "14d", label: "14d" }, { id: "30d", label: "30d" }];
  return <div className="h-dvh overflow-y-auto bg-background text-foreground">
    <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-2 border-b border-border bg-background/95 px-3 py-2 backdrop-blur sm:px-4">
      <Link to="/" aria-label="Event Hub SG — main events" className="flex min-w-0 items-center gap-3 rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"><img src={logo} alt="Event Hub SG" className="h-10 w-12 shrink-0 object-contain"/><div><div className="text-sm font-semibold">Event Hub SG</div><div className="font-mono text-[10px] uppercase text-muted-foreground">Analytics studio / Singapore</div></div></Link>
      <div className="flex gap-1"><Button variant="ghost" size="icon" aria-label="Refresh analytics" title="Refresh analytics" onClick={() => void refetch()}><RotateCcw className={cn(isFetching && "animate-spin")}/></Button><Button asChild variant="outline" size="sm"><Link to="/"><ArrowLeft/>Events</Link></Button></div>
    </header>
    <main className="mx-auto max-w-[1600px] px-3 py-3 sm:px-4">
      <div className="mb-2 flex flex-wrap items-end justify-between gap-2"><div><div className="mb-0.5 font-mono text-[10px] uppercase text-muted-foreground">Community intelligence · SGT / UTC+8</div><h1 className="text-xl font-semibold">Analytics Studio</h1></div><div className="font-mono text-xs text-muted-foreground">{events.length.toLocaleString()} retained records · {active} active · {events.length - active} past</div></div>
      <div className="mb-2 grid grid-cols-2 gap-x-4 gap-y-2 border-y border-border py-2 sm:grid-cols-4">
        {[{ label: "Events in scope", hint: "Unique retained events matching the current time window and filters.", value: filtered.length.toLocaleString() }, { label: "Reported RSVPs", hint: "Sum of source-reported RSVPs, not verified attendance or ticket sales.", value: rsvps.toLocaleString() }, { label: "Avg. RSVPs / event", hint: "Reported RSVPs divided by all events in scope; missing counts contribute zero.", value: (filtered.length ? rsvps / filtered.length : 0).toFixed(1) }, { label: "Venues in scope", hint: "Distinct published locations across sources, using addresses when venue names are missing.", value: new Set(filtered.map(eventVenueKey).filter(Boolean)).size.toLocaleString() }].map((kpi) => <div key={kpi.label}><div className="flex items-center gap-1 font-mono text-[10px] uppercase text-muted-foreground">{kpi.label}<HelpHint label={kpi.label}>{kpi.hint}</HelpHint></div><div className="mt-0.5 font-mono text-xl font-medium">{kpi.value}</div></div>)}
      </div>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2"><div className="flex flex-wrap gap-1" aria-label="Time window">{windows.map((w) => <Button key={w.id} size="sm" tooltip={WINDOW_HINTS[w.id]} variant={window === w.id ? "default" : "ghost"} aria-pressed={window === w.id} onClick={() => { setWindow(w.id); setSelection(null); }}>{w.label}</Button>)}</div>
        <div className="flex gap-1"><Button size="icon" variant={columns === 2 ? "secondary" : "ghost"} aria-label="Two columns" title="Two columns" onClick={() => setColumns(2)}><Columns2/></Button><Button size="icon" variant={columns === 3 ? "secondary" : "ghost"} aria-label="Three columns" title="Three columns" onClick={() => setColumns(3)}><Columns3/></Button>
          {(["bar_v", "bar_h", "pie", "donut"] as ChartType[]).map((type) => { const Icon = MODES[type].icon; return <Button key={type} size="icon" variant="ghost" aria-label={`All panels: ${MODES[type].label}`} title={`All panels: ${MODES[type].label}`} onClick={() => preset(type)}><Icon/></Button>; })}
          <Button size="icon" variant="ghost" aria-label="Reset charts" tooltip="Restore default chart types; keep your filters." onClick={() => preset("reset")}><RotateCcw/></Button>
        </div>
      </div>
      <div className="mb-2 flex flex-wrap items-center gap-1 border-b border-border pb-1.5">
        {(["AI", "Tech", "Finance"] as Category[]).map((cat) => <Button key={cat} size="sm" variant={category === cat ? "secondary" : "ghost"} onClick={() => { setCategory(category === cat ? null : cat); setSelection(null); }} aria-pressed={category === cat}>{cat}</Button>)}<span className="mx-2 h-4 border-l border-border"/>
        {(["luma", "meetup", "eventbrite"] as Source[]).map((prov) => <Button key={prov} size="sm" variant={source === prov ? "secondary" : "ghost"} onClick={() => { setSource(source === prov ? null : prov); setSelection(null); }} aria-pressed={source === prov}>{SOURCE_LABEL[prov]}</Button>)}
        {(category || source || venue || selection) && <Button variant="outline" size="sm" onClick={() => { setCategory(null); setSource(null); setVenue(null); setSelection(null); }}><X/>Clear filters</Button>}
        {venue && <span className="max-w-full truncate font-mono text-xs text-primary">{events.map(eventVenue).find((label) => label?.toLocaleLowerCase("en-SG") === venue) ?? venue}</span>}
      </div>
      {maximized && <div className="mb-2 flex items-center justify-between border-b border-border pb-1.5"><span className="text-sm font-semibold">{PANELS.find((p) => p.id === maximized)?.title}</span><Button size="sm" variant="outline" onClick={() => setMaximized(null)}><Minimize2/>All panels</Button></div>}
      <div className={cn("grid gap-2", maximized ? "grid-cols-1" : columns === 3 ? "grid-cols-1 md:grid-cols-2 xl:grid-cols-3" : "grid-cols-1 md:grid-cols-2")}>
        {PANELS.filter((p) => !maximized || p.id === maximized).map((panel, index) => <article key={panel.id} className="min-w-0 rounded-md border border-border bg-card p-2" aria-label={panel.title}>
          <div className="mb-1.5 flex items-start justify-between gap-2"><div className="min-w-0"><div className="font-mono text-[9px] uppercase text-muted-foreground">Dimension {String(PANELS.indexOf(panel) + 1).padStart(2, "0")}</div><div className="flex items-center gap-1"><h2 className="mt-0.5 text-sm font-semibold">{panel.title}</h2><HelpHint label={panel.title}>{PANEL_HINTS[panel.id]}</HelpHint></div></div><Button size="icon" variant="ghost" className="h-7 w-7 shrink-0" title={maximized ? "Restore panels" : `Maximize ${panel.title}`} aria-label={maximized ? "Restore panels" : `Maximize ${panel.title}`} onClick={() => setMaximized(maximized ? null : panel.id)}>{maximized ? <Minimize2/> : <Maximize2/>}</Button></div>
          <div className="mb-1.5 flex flex-wrap gap-1 border-b border-border pb-1">{panel.availableTypes.map((type) => { const Icon = MODES[type].icon; return <Button key={type} variant={modes[panel.id] === type ? "secondary" : "ghost"} size="icon" className="h-7 w-7" aria-label={`${panel.title}: ${MODES[type].label}`} title={MODES[type].label} onClick={() => setModes((old) => ({ ...old, [panel.id]: type }))}><Icon/></Button>; })}</div>
          <AnalyticsChart data={datasets[panel.id]} type={modes[panel.id]} onSelect={(point) => select(panel.id, point)} selected={selection?.panel === panel.id ? selection.point.id : undefined}/>
          <div className="mt-1 border-t border-border pt-1 font-mono text-[9px] text-muted-foreground">{panel.id === "weekly_momentum" ? "Scheduled starts · calendar weeks in SGT" : panel.id === "crowd_tiers" ? "Source RSVP figures · not verified attendance" : panel.id === "source_platforms" ? "Primary source · merged events counted once" : `${datasets[panel.id].reduce((n, p) => n + p.value, 0)} events · reported RSVPs`}</div>
        </article>)}
      </div>
      <section className="mt-3 border-t border-border pt-2" aria-label="Filtered events"><div className="mb-1.5 flex flex-wrap items-center justify-between gap-2"><h2 className="text-base font-semibold">{selection ? selection.point.label : "Events in scope"} <span className="font-mono text-xs text-muted-foreground">/ {listing.length}</span></h2><span className="font-mono text-[10px] uppercase text-muted-foreground">Earliest first · Singapore time</span></div>
        {!listing.length && <p className="py-6 text-center text-sm text-muted-foreground">No events match these filters.</p>}
        <div className="divide-y divide-border">{listing.map((e) => <div key={e.id} className="grid gap-1 py-1.5 sm:grid-cols-[160px_minmax(0,1fr)_auto]"><div className="font-mono text-xs text-muted-foreground">{new Date(e.start_time).toLocaleString("en-SG", { timeZone: "Asia/Singapore", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" })}</div><div className="min-w-0"><Button asChild variant="link" className="h-auto max-w-full justify-start whitespace-normal p-0 text-left text-sm"><Link to="/events/$id" params={{ id: e.id }}>{e.title}<ArrowUpRight/></Link></Button><div className="mt-1 text-xs text-muted-foreground">{eventVenue(e) || "Venue unannounced"} · {CATEGORY_LABEL[e.category]} · {SOURCE_LABEL[e.primary_source]}</div></div><div className="font-mono text-xs text-muted-foreground">{e.rsvp_count.toLocaleString()} RSVPs</div></div>)}</div>
      </section>
    </main>
  </div>;
}