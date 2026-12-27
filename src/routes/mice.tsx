import { ExternalEventLink } from "@/components/ExternalEventLink";
import { externalEventHref, parseHttpsUrl } from "@/lib/event-urls";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery, useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState, type ComponentRef } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Panel, PanelGroup } from "react-resizable-panels";
import { PanelSlider } from "@/components/PanelSlider";
import { ScrapeStatusIcon } from "@/components/StatusIndicator";
import { ImportCountdown } from "@/components/ImportCountdown";
import { Search, RotateCcw, ArrowUpRight, MapPin, ArrowLeft, LayoutList, LayoutGrid, CalendarDays, SlidersHorizontal, Activity, Radio, Check, Sparkles, Palette, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { EventImage } from "@/components/EventImage";
import { OrganiserHistory } from "@/components/OrganiserHistory";
import { Countdown, useNow } from "@/components/Countdown";
import { TimeRange, MiceEndDate, MrtBadge, CAT_SOLID, MICE_GLOW, MICE_GLOW_ACTIVE } from "@/components/EventBits";
import { RelatedEventsStrip } from "@/components/RelatedEventsStrip";
import { MiceMark, ClusterMark } from "@/components/Marks";
import { eventVenueCluster, VENUE_CLUSTERS } from "@/lib/analytics";
import { useIsMobile } from "@/hooks/use-mobile";
import { MiceCalendar } from "@/components/MiceCalendar";
import { MiceDateFilters } from "@/components/MiceDateFilters";
import { miceQuery } from "@/lib/mice-query";
import { eventsQuery } from "@/lib/events";
import { isActiveEvent } from "@/lib/analytics";
import { getMiceStatus } from "@/lib/mice-status.functions";
import { miceStartingSoon, type MiceEvent } from "@/lib/mice";
import { EMPTY_MICE_WHEN, filterMiceEvents, miceFreshKind, singaporeParts, type MiceWhen } from "@/lib/mice-browsing";
import { cn } from "@/lib/utils";
import logo from "@/assets/event-hub-sg-mark-transparent.png";

export const Route = createFileRoute("/mice")({
  head: () => ({ meta: [
    { title: "Singapore MICE Events — Event Hub SG" },
    { name: "description", content: "Upcoming Singapore exhibitions, trade fairs and conferences at Singapore EXPO, Sands Expo and Suntec, with published dates and event links." },
    { property: "og:title", content: "Singapore MICE Events — Event Hub SG" },
    { property: "og:description", content: "Explore Singapore convention and exhibition events across venue calendars and MICE directories." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
  ] }),
  loader: ({ context }) => context.queryClient.ensureQueryData(miceQuery),
  component: MiceWorkspace,
});
const dateLabel = (e: MiceEvent) => new Date(e.start_time).toLocaleDateString("en-SG", { timeZone: "Asia/Singapore", weekday: "short", day: "numeric", month: "short", year: "numeric" });
type View = "list" | "grid" | "calendar";
type MobileView = "feed" | "filters" | "calendar" | "status";
function MiceWorkspace() {
  const { data, refetch, isFetching } = useSuspenseQuery({ ...miceQuery, refetchInterval: 180_000, refetchOnWindowFocus: true });
  const mainFeed = useQuery({ ...eventsQuery, refetchInterval: 180_000, refetchOnWindowFocus: true });
  const now = useNow();
  const mobile = useIsMobile();
  const searchRef = useRef<HTMLInputElement>(null);
  const detailRef = useRef<HTMLElement>(null);
  const filtersPanelRef = useRef<ComponentRef<typeof Panel>>(null);
  const [filtersCollapsed, setFiltersCollapsed] = useState(false);
  const [filtersBarHidden, setFiltersBarHidden] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      if (filtersPanelRef.current?.isCollapsed()) setFiltersCollapsed(true);
    });
    return () => cancelAnimationFrame(id);
  }, []);
  const [detailOpen, setDetailOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [venues, setVenues] = useState<Set<string>>(() => new Set());
  const [categories, setCategories] = useState<Set<string>>(() => new Set(["AI", "Tech", "Finance"]));
  const [selected, setSelected] = useState<string | null>(null);
  const [when, setWhen] = useState<MiceWhen>(EMPTY_MICE_WHEN);
  const [view, setView] = useState<View>("list");
  const [mobileView, setMobileView] = useState<MobileView>("feed");
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [freshOnly, setFreshOnly] = useState(false);
  const getStatus = useServerFn(getMiceStatus);
  const status = useQuery({ queryKey: ["mice-status"], queryFn: () => getStatus(), refetchInterval: 60_000 });
  const active = useMemo(() => filterMiceEvents(data, { query: "", venues: new Set(), categories: new Set(), when: EMPTY_MICE_WHEN }, now), [data, now]);
  const filtered = useMemo(() => filterMiceEvents(active, { query, venues, categories, when, freshOnly }, now), [active, query, venues, categories, when, freshOnly, now]);
  const otherEvents = useMemo(() => (mainFeed.data ?? []).filter((e) => isActiveEvent(e, now)), [mainFeed.data, now]);
  const calendarOpen = mobile ? mobileView === "calendar" : view === "calendar";
  const displayed = calendarOpen && selectedDate ? filtered.filter((e) => singaporeParts(e.start_time).date === selectedDate) : filtered;
  const event = displayed.find((e) => e.id === selected) ?? displayed[0] ?? null;
  const venueOptions = [...new Set(active.map((e) => e.venue_name))].sort();
  const toggle = (value: string, set: React.Dispatch<React.SetStateAction<Set<string>>>) => set((old) => { const next = new Set(old); if (next.has(value)) next.delete(value); else next.add(value); return next; });
  const pick = (id: string) => { setSelected(id); if (mobile) setDetailOpen(true); detailRef.current?.scrollTo({ top: 0 }); };
  const clear = () => { setQuery(""); setCategories(new Set()); setVenues(new Set()); setWhen(EMPTY_MICE_WHEN); setSelectedDate(null); setFreshOnly(false); };
  const freshCount = active.filter((e) => miceFreshKind(e, now)).length;
  const openFresh = () => { clear(); setFreshOnly(true); setView("list"); setMobileView("feed"); };
  useEffect(() => {
    if (mobile) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target.closest("input, textarea, select, [contenteditable=true]")) { if (e.key === "Escape") target.blur(); return; }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const index = displayed.findIndex((item) => item.id === event?.id);
      if (["j", "k", "ArrowDown", "ArrowUp"].includes(e.key)) {
        e.preventDefault(); const delta = e.key === "j" || e.key === "ArrowDown" ? 1 : -1;
        const next = displayed[Math.max(0, Math.min(displayed.length - 1, index + delta))];
        if (next) { setSelected(next.id); document.getElementById(`mice-${next.id}`)?.scrollIntoView({ block: "nearest" }); }
      }
      if (e.key === "/") { e.preventDefault(); searchRef.current?.focus(); }
      if (e.key === "g") setView((old) => old === "grid" ? "list" : "grid");
      if (e.key === "o" && event) {
        const href = externalEventHref(event.source_url);
        if (href) window.open(href, "_blank", "noopener,noreferrer");
      }
    };
    window.addEventListener("keydown", onKey); return () => window.removeEventListener("keydown", onKey);
  }, [mobile, displayed, event]);
  const filters = <><MiceDateFilters value={when} onChange={setWhen} now={now}/><div className="mb-3 flex items-center justify-between font-mono text-xs text-muted-foreground"><span>Convention centres</span><Button size="sm" variant="ghost" onClick={() => setVenues(new Set())}>All centres</Button></div><div className="space-y-1">{venueOptions.map((v) => <Button key={v} size="sm" variant={venues.has(v) ? "secondary" : "ghost"} aria-pressed={venues.has(v)} onClick={() => toggle(v, setVenues)} className="h-auto min-h-9 w-full justify-between whitespace-normal text-left"><span>{v}</span><span className="shrink-0 font-mono text-[10px]">{active.filter((e) => e.venue_name === v).length}</span></Button>)}</div><Button variant="outline" className="mt-4 w-full" onClick={clear}>Clear all filters</Button></>;
  const quickFilters = <div className="flex shrink-0 flex-wrap items-center gap-1 border-b border-border px-3 py-2" aria-label="Category filter"><Button size="sm" variant={!categories.size ? "secondary" : "ghost"} aria-pressed={!categories.size} onClick={() => setCategories(new Set())}>All categories</Button>{(["AI", "Tech", "Finance"] as const).map((c) => <Button key={c} size="sm" variant="outline" aria-pressed={categories.has(c)} onClick={() => toggle(c, setCategories)} className={cn("rounded-full px-2", categories.has(c) && CAT_SOLID[c])}>{categories.has(c) && <Check/>}{c}<span className="font-mono text-[10px]">{active.filter((e) => e.category === c).length}</span></Button>)}</div>;
  const statusPanel = <section className="space-y-3 p-4" aria-label="MICE scrape status"><h2 className="flex items-center gap-2 text-sm font-semibold"><Activity className="size-4"/>MICE scrape status</h2><div className="font-mono text-xs text-muted-foreground">Saturdays · 07:00–07:15 SGT<ImportCountdown source="mice" /></div><div className="font-mono text-xs">{status.isError ? "Temporarily unavailable" : status.data ? `${status.data.filter((s) => s.status === "ok").length} / ${status.data.length} sources completed · ${status.data.reduce((n, s) => n + s.kept, 0)} events kept` : "Loading status…"}</div>{status.data && <div className="grid grid-cols-1 gap-2 font-mono text-[10px] text-muted-foreground sm:grid-cols-2 lg:grid-cols-4">{status.data.map((s) => <div key={s.id} className="min-w-0"><span className="inline-flex items-center gap-1"><ScrapeStatusIcon status={s.status} found={s.kept} />{s.label}</span><ImportCountdown source={s.id} />{s.error && <div className="break-words text-warn">{s.error}</div>}</div>)}</div>}{status.data?.some((s) => s.status !== "ok") && <p className="text-xs text-muted-foreground">Skipped sources do not block the remaining sources from completing.</p>}</section>;
  const renderCard = (e: MiceEvent) => <MiceCard key={e.id} event={e} selected={event?.id === e.id} onSelect={() => pick(e.id)} now={now} fresh={freshOnly}/>;
  const feed = calendarOpen ? <MiceCalendar events={filtered} otherEvents={otherEvents} now={now} selectedDate={selectedDate} onSelectDate={setSelectedDate} renderEvent={renderCard}/> : <><div className="mb-3 flex flex-wrap items-center justify-between gap-2"><span className="font-mono text-[11px] text-muted-foreground">{displayed.length} of {active.length} events · earliest first · SGT</span>{freshOnly && <Button size="sm" variant="outline" onClick={() => setFreshOnly(false)}><ArrowLeft/>All events</Button>}</div><div className={cn(view === "grid" && !mobile ? "grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-2" : "space-y-2")}>{displayed.map(renderCard)}</div>{!displayed.length && <p className="py-12 text-center font-mono text-xs text-muted-foreground">No events match these filters.</p>}</>;
  const switchTheme = () => { const current = document.documentElement.dataset["theme"]; const theme = current === "paper" ? "carbon" : current === "carbon" ? "cobalt" : "paper"; document.documentElement.dataset["theme"] = theme; document.documentElement.classList.toggle("dark", theme !== "paper"); window.localStorage.setItem("highsignal-theme", theme); };
  return <div className="touch-workspace flex h-dvh flex-col overflow-hidden bg-background text-foreground">
    <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-2"><Link to="/" aria-label="Event Hub SG — main events" className="flex items-center gap-2"><img src={logo} alt="Event Hub SG" className="h-9 w-11 shrink-0 object-contain"/><MiceMark className="size-4 text-primary"/><span className="text-xs font-semibold">Event Hub SG <span className="text-muted-foreground">/ MICE</span></span></Link><div className="flex items-center gap-1"><Button asChild variant="ghost" size="icon" aria-label="Main events"><Link to="/"><ArrowLeft/></Link></Button><Button asChild variant="ghost" size="icon" aria-label="Analytics"><Link to="/analytics"><Activity/></Link></Button><Button size="icon" variant="ghost" aria-label="Change theme" onClick={switchTheme}><Palette/></Button><Button variant="ghost" size="icon" aria-label="Refresh MICE events" onClick={() => { void refetch(); void status.refetch(); }}><RotateCcw className={cn(isFetching && "animate-spin")}/></Button></div><div className="relative w-full min-w-0 lg:order-2 lg:max-w-lg"><Search className="absolute left-2 top-2.5 size-4 text-muted-foreground"/><input ref={searchRef} aria-label="Search MICE events" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search events, venues" className="h-9 w-full rounded border border-border bg-secondary/40 pl-8 pr-3 text-sm outline-none focus:border-ring"/></div><div className="flex items-center gap-1 lg:order-3">{!mobile && <div className="flex rounded border border-border">{([{ id: "list", label: "List view", Icon: LayoutList }, { id: "grid", label: "Grid view", Icon: LayoutGrid }, { id: "calendar", label: "Calendar view", Icon: CalendarDays }] as const).map(({ id, label, Icon }) => <Button key={id} variant="ghost" size="icon" aria-label={label} aria-pressed={view === id} className={cn(view === id && "text-primary bg-secondary")} onClick={() => { setView(id); setSelectedDate(null); }}><Icon/></Button>)}</div>}<Button size="sm" variant={freshOnly ? "secondary" : "ghost"} onClick={openFresh} aria-label="New and updated MICE events"><Sparkles/>New <span className="font-mono text-[10px]">{freshCount}</span></Button></div></header>
    {mobile ? <><main className="min-h-0 flex-1 overflow-y-auto pb-4">{mobileView === "filters" ? <div className="p-4"><h1 className="mb-3 text-base font-semibold">Filter MICE events</h1>{quickFilters}{filters}<Button className="mt-4 w-full" onClick={() => setMobileView("feed")}>Show {filtered.length} events</Button></div> : mobileView === "status" ? statusPanel : <>{quickFilters}<div className="p-3">{feed}</div></>}</main><nav className="grid shrink-0 grid-cols-4 border-t border-border bg-background pb-[env(safe-area-inset-bottom)]" aria-label="MICE navigation">{([{ id: "feed", label: "Discover", Icon: Radio }, { id: "filters", label: "Filters", Icon: SlidersHorizontal }, { id: "calendar", label: "Calendar", Icon: CalendarDays }, { id: "status", label: "Status", Icon: Activity }] as const).map(({ id, label, Icon }) => <Button key={id} variant="ghost" aria-pressed={mobileView === id} className={cn("h-16 flex-col gap-1 rounded-none text-[10px]", mobileView === id && "text-primary")} onClick={() => { setMobileView(id); if (id === "calendar") setSelectedDate(null); }}><Icon/>{label}</Button>)}</nav></> : <><PanelGroup direction="horizontal" autoSaveId="mice-workspace" className="min-h-0 flex-1"><Panel
              ref={filtersPanelRef}
              defaultSize={20}
              minSize={17}
              maxSize={30}
              collapsible
              collapsedSize={4}
              onCollapse={() => setFiltersCollapsed(true)}
              onExpand={() => {
                setFiltersCollapsed(false);
                setFiltersBarHidden(false);
              }}
              className={cn("relative border-r border-border bg-sidebar", !filtersCollapsed && "overflow-visible")}
            >
              {filtersCollapsed ? (
                filtersBarHidden ? (
                  <div className="flex h-full items-center justify-center">
                    <button
                      type="button"
                      aria-label="Show filters bar"
                      title="Show filters bar"
                      onClick={() => filtersPanelRef.current?.expand()}
                      className="flex shrink-0 cursor-pointer flex-col items-center gap-2.5 rounded-full border border-primary/40 bg-primary px-2.5 py-4 text-primary-foreground shadow-md transition-transform hover:scale-105 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
                    >
                      <PanelLeftOpen className="size-6" />
                      <span className="font-mono text-[11px] uppercase tracking-[0.2em] [writing-mode:vertical-rl]">Filters</span>
                    </button>
                  </div>
                ) : (
                  <div className="relative h-full w-full">
                    <button
                      type="button"
                      aria-label="Hide filters bar"
                      title="Hide filters bar"
                      onClick={() => setFiltersBarHidden(true)}
                      className="group absolute inset-x-1 inset-y-2 flex cursor-pointer flex-col items-center justify-center gap-3 rounded-md border border-border bg-secondary/70 text-muted-foreground transition-colors hover:border-primary hover:bg-accent hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
                    >
                      <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted-foreground [writing-mode:vertical-rl] group-hover:text-foreground">
                        Filters
                      </span>
                      <PanelLeftClose className="size-3.5 shrink-0 opacity-0 transition-opacity group-hover:opacity-60" />
                    </button>
                    <button
                      type="button"
                      aria-label="Show filters"
                      title="Show filters"
                      onClick={() => filtersPanelRef.current?.expand()}
                      className="absolute inset-x-0 top-3 mx-auto grid size-7 cursor-pointer place-items-center rounded-md border border-border bg-background text-muted-foreground transition-colors hover:border-primary hover:bg-accent hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
                    >
                      <PanelLeftOpen className="size-4" />
                    </button>
                  </div>
                )
              ) : (
                <>
                  <aside aria-label="MICE filters" className="h-full overflow-y-auto p-3">
                    <div className="-mt-1 mb-1 flex items-center justify-between">
                      <h1 className="flex items-center gap-2 text-sm font-semibold"><MiceMark className="size-4"/>Singapore MICE</h1>
                      <Button variant="ghost" size="icon" aria-label="Minimise filters" title="Minimise filters" onClick={() => filtersPanelRef.current?.collapse()}>
                        <PanelLeftClose className="size-4" />
                      </Button>
                    </div>
                    {filters}
                  </aside>
                  <button
                    type="button"
                    aria-label="Minimise filters"
                    title="Minimise filters"
                    onClick={() => filtersPanelRef.current?.collapse()}
                    className="absolute right-1.5 top-[45%] z-10 grid size-[70px] cursor-pointer place-items-center rounded-full border border-border bg-background text-muted-foreground shadow-sm transition-colors hover:border-primary hover:bg-accent hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    <PanelLeftClose className="size-[40px]" />
                  </button>
                </>
              )}
            </Panel><PanelSlider/><Panel defaultSize={48} minSize={30} className="flex flex-col bg-gridlines">{quickFilters}<main className="min-h-0 flex-1 overflow-y-auto p-3" aria-label="MICE event list">{feed}</main></Panel><PanelSlider/><Panel defaultSize={32} minSize={25}><aside ref={detailRef} className="h-full min-h-0 overflow-y-auto overscroll-contain" aria-label="MICE event details">{event ? <MiceDetails event={event} pool={active} onSelect={pick}/> : <p className="p-4 text-sm text-muted-foreground">No event selected.</p>}</aside></Panel></PanelGroup><footer className="shrink-0 border-t border-border"><details><summary className="cursor-pointer px-3 py-2 font-mono text-[10px] text-muted-foreground">MICE scrape status · Saturdays 07:00 SGT</summary>{statusPanel}</details></footer></>}
    <Sheet open={mobile && detailOpen && !!event} onOpenChange={setDetailOpen}><SheetContent side="right" className="touch-workspace flex h-dvh w-[92%] max-w-lg flex-col gap-0 p-0 sm:max-w-lg" aria-describedby={undefined}><div className="shrink-0 border-b border-border px-4 py-4 pr-12"><SheetTitle className="text-sm">Event details</SheetTitle></div><div className="min-h-0 flex-1 overflow-y-auto overscroll-contain" role="region" aria-label="MICE event details">{event && <MiceDetails event={event} pool={active} onSelect={pick}/>}</div></SheetContent></Sheet>
  </div>;
}
function MiceCard({ event: e, selected, onSelect, now, fresh }: { event: MiceEvent; selected: boolean; onSelect: () => void; now: number; fresh: boolean }) {
  return <article id={`mice-${e.id}`} role="button" tabIndex={0} aria-label={`Open ${e.title}`} aria-pressed={selected} onClick={onSelect} onKeyDown={(ev) => { if (ev.target !== ev.currentTarget) return; if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); onSelect(); } }} className={cn("cursor-pointer rounded border border-border bg-card p-3 outline-none transition-[border-color,box-shadow,background-color] focus-visible:ring-2 focus-visible:ring-ring", MICE_GLOW, miceStartingSoon(e, now) && "bg-event-soon", selected && MICE_GLOW_ACTIVE)}>
    <div className="flex gap-3"><div className="relative w-24 shrink-0 self-start sm:w-28"><EventImage src={e.image_url} alt={e.title} className="aspect-video w-full rounded-md border border-border" poster={{ title: e.title, category: e.category ?? "Other", start_time: e.start_time, venue_name: e.venue_name, address: e.address, is_mice: true, compact: true }}/></div><div className="min-w-0 flex-1"><div className="mb-1 flex flex-wrap items-center gap-1 font-mono text-[10px] text-muted-foreground"><span>{dateLabel(e)}</span><MiceEndDate event={e}/>{!e.date_only && <TimeRange start={e.start_time} end={e.end_time}/>}<Countdown start={e.date_only ? `${e.start_time.slice(0, 10)}T00:00:00+08:00` : e.start_time} now={now}/> {miceStartingSoon(e, now) && <span className="text-soon">Within 3 days</span>}{fresh && <span className="text-primary">{miceFreshKind(e, now)?.toUpperCase()}</span>}</div><h2 className="text-sm font-semibold leading-snug">{e.title}</h2><p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{e.description}</p><div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground"><MapPin className="size-3 shrink-0"/>{e.venue_name}<MrtBadge e={e}/></div></div></div>
    <div className="mt-2 flex flex-wrap items-center justify-between gap-2"><span className="font-mono text-[10px] text-muted-foreground">{e.ticket_price ?? "Price unannounced"}</span><div className="flex flex-wrap gap-1"><Button size="sm" variant="ghost" className="h-7 px-2 text-[10px]" onClick={(ev) => { ev.stopPropagation(); onSelect(); }}>Details</Button><Button asChild size="sm" variant="outline" className="h-7 px-2 text-[10px]"><ExternalEventLink href={e.source_url} onClick={(ev) => ev.stopPropagation()}>Event website<ArrowUpRight/></ExternalEventLink></Button><Button asChild size="sm" className="h-7 px-2 text-[10px]" title="Open the listed event page to register"><ExternalEventLink href={e.source_url} aria-label={`Register for ${e.title}`} onClick={(ev) => ev.stopPropagation()}>Register<ArrowUpRight/></ExternalEventLink></Button></div></div>
  </article>;
}
function MiceDetails({ event: e, pool, onSelect }: { event: MiceEvent; pool: readonly MiceEvent[]; onSelect: (id: string) => void }) {
  const district = eventVenueCluster(e);
  return <div className="p-4" key={e.id}><EventImage src={e.image_url} alt={e.title} className="mb-3 aspect-video w-full rounded border border-border" poster={{ title: e.title, category: e.category ?? "Other", start_time: e.start_time, venue_name: e.venue_name, address: e.address, is_mice: true }}/><h2 className="mt-2 text-xl font-semibold">{e.title}</h2><div className="mt-2 font-mono text-xs text-muted-foreground">{dateLabel(e)} · <MiceEndDate event={e}/>{!e.date_only && <div className="mt-1"><TimeRange start={e.start_time} end={e.end_time}/> SGT</div>}</div><Button asChild className="my-4 w-full"><ExternalEventLink href={e.source_url}>Event website<ArrowUpRight/></ExternalEventLink></Button><h3 className="mb-2 font-mono text-[10px] uppercase text-muted-foreground">Description</h3><p className="whitespace-pre-line text-sm leading-relaxed">{e.description ?? "Description not published."}</p><OrganiserHistory event={{ ...e, id: `mice:${e.id}`, host_name: null }}/><h3 className="mb-2 mt-5 font-mono text-[10px] uppercase text-muted-foreground">Venue</h3><div className="flex items-start gap-2 text-sm"><MapPin className="size-4 shrink-0 text-primary"/>{e.venue_name}</div>{e.address && <p className="mt-2 text-xs text-muted-foreground">{e.address}</p>}<div className="mt-2 flex flex-wrap items-center gap-2 font-mono text-[11px] text-muted-foreground">{district && <span className="inline-flex items-center gap-1.5"><ClusterMark id={district} className="size-3.5 text-primary"/>{VENUE_CLUSTERS.find((cluster) => cluster.id === district)?.label}</span>}<MrtBadge e={e}/></div><Button asChild variant="link" className="mt-2 h-auto p-0 text-xs"><a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(e.address || e.venue_name)}`} target="_blank" rel="noreferrer">Open in maps<ArrowUpRight/></a></Button><h3 className="mb-2 mt-5 font-mono text-[10px] uppercase text-muted-foreground">Tickets</h3><p className="text-sm">{e.ticket_price ?? "Price unannounced"}</p><h3 className="mb-2 mt-5 font-mono text-[10px] uppercase text-muted-foreground">Listed on</h3><div className="flex flex-col gap-2">{e.source_links.map((value) => {
    const url = parseHttpsUrl(value);
    return url ? <Button key={value} asChild variant="link" className="h-auto justify-start whitespace-normal p-0 text-left text-xs"><ExternalEventLink href={url.href}>{url.hostname}<ArrowUpRight className="size-3"/></ExternalEventLink></Button> : null;
  })}</div><RelatedEventsStrip event={e} pool={pool} onSelect={onSelect}/></div>;
}
