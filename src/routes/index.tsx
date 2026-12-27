import { Provenance } from "@/components/Provenance";
import { ExternalEventLink } from "@/components/ExternalEventLink";
import { externalEventHref } from "@/lib/event-urls";
import { createFileRoute, Link, useHydrated } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Fragment, useEffect, useMemo, useRef, useState, type ComponentRef } from "react";
import { createPortal } from "react-dom";
import { Panel, PanelGroup } from "react-resizable-panels";
import { PanelSlider } from "@/components/PanelSlider";
import { ScrapeStatusIcon } from "@/components/StatusIndicator";
import { ImportCountdown } from "@/components/ImportCountdown";

import { nextScheduledImport } from "@/lib/import-schedule";
import { motion, AnimatePresence } from "motion/react";
import {
  Search,
  Sun,
  Moon,
  CalendarDays,
  CalendarPlus,
  Copy,
  Check,
  MapPin,
  ArrowUpRight,
  LayoutList,
  LayoutGrid,
  Activity,
  Keyboard,
  SlidersHorizontal,
  Radio,
  ChevronLeft,
  Palette,
  X,
  Bell,
  BellRing,
  Ticket,
  ChevronDown,
  Sparkles,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useServerFn } from "@tanstack/react-start";
import { getAiUsage, getScrapeStatus } from "@/lib/status.functions";
import { getMiceStatus } from "@/lib/mice-status.functions";
import { useIsMobile } from "@/hooks/use-mobile";
import { eventsQuery, SOURCE_LABEL } from "@/lib/events";
import { miceQuery } from "@/lib/mice-query";
import { matchesSearch } from "@/lib/search";
import {
  MAX_DAYS_AHEAD,
  daysAheadCount,
  daysAheadLabel,
  daysAheadOffset,
  daysAheadPreset,
  typedDaysToOffset,
} from "@/lib/days-ahead";
import { combineWorkspaceEvents, feedHasSource, feedMatchesWhen, isActiveFeedEvent, type FeedEvent as EventRow } from "@/lib/workspace-events";
import { BranchedMenu, type Branch } from "@/components/BranchedMenu";
import {
  ApprovalPill,
  RsvpSignal,
  SourceStamp,
  SRC_DOT,
  fmtDate,
  TagPill,
  CAT_CLASS,
  CAT_EDGE,
  CAT_GLOW,
  CAT_GLOW_ACTIVE,
  MICE_GLOW,
  MICE_GLOW_ACTIVE,
  TicketAvailability,
  TimeRange,
  MiceEndDate,
  MrtBadge,
} from "@/components/EventBits";
import { Countdown, useNow } from "@/components/Countdown";
import { useNewEventAlerts } from "@/hooks/use-new-event-alerts";
import { Button } from "@/components/ui/button";
import { AnalyticsMark, ArchetypesMark, ClusterMark, MiceMark } from "@/components/Marks";
import { eventVenueCluster, VENUE_CLUSTERS, reportedRsvps } from "@/lib/analytics";
import logoMark from "@/assets/event-hub-sg-mark-transparent.png";
import { miceStartingSoon } from "@/lib/mice";
import { weekendOffsets } from "@/lib/mice-browsing";
import { countEventsOnDay, isEventToday, singaporeDayKey } from "@/lib/event-today";
import { freshBySource, freshEvents, freshSummary } from "@/lib/fresh-events";
import { liveState, sgDay, skyPhase } from "@/lib/time-horizon";
import { EventImage } from "@/components/EventImage";
import { RelatedEventsStrip } from "@/components/RelatedEventsStrip";
import { ACCESS_FILTERS, matchesAccessFilter, nearestMrt } from "@/lib/singapore-discovery";
import { CalendarDensityDots } from "@/components/CalendarDensityDots";
import { SingaporeSkyline } from "@/components/SingaporeSkyline";
import { EventContext } from "@/components/EventContext";
import { OrganiserHistory } from "@/components/OrganiserHistory";
import { LumaAccountControl, LumaStatusDot } from "@/components/LumaRegistration";


export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Event Hub SG — Tech, AI, Finance & Singapore MICE Events" },
      {
        name: "description",
        content:
          "Browse Singapore tech, AI, finance and MICE events from Luma, Eventbrite, Meetup and convention centres in one filtered feed and calendar.",
      },
      { property: "og:title", content: "Event Hub SG — curated tech, AI & finance events" },
      {
        property: "og:description",
        content:
          "One chronological Singapore feed and calendar for tech, AI, finance and MICE events, with shared filters and countdowns.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Workspace,
});

const CAT_DOT = { AI: "bg-cat-ai", Tech: "bg-cat-tech", Finance: "bg-cat-finance", Other: "bg-muted-foreground" } as const;
type Theme = "carbon" | "paper" | "cobalt";
type MobileView = "feed" | "filters" | "calendar" | "status" | "detail";
type WorkspaceView = "list" | "grid" | "calendar";
const THEMES: { id: Theme; label: string; swatch: string }[] = [
  { id: "carbon", label: "Carbon", swatch: "bg-theme-carbon" },
  { id: "paper", label: "Paper", swatch: "bg-theme-paper" },
  { id: "cobalt", label: "Cobalt", swatch: "bg-theme-cobalt" },
];

function Workspace() {
  const workspaceNow = useNow();
  const { data: retainedEvents = [], isLoading: mainLoading } = useQuery({
    ...eventsQuery,
    refetchInterval: 3 * 60_000,
    refetchOnWindowFocus: true,
  });
  const { data: miceEvents = [], isLoading: miceLoading, isError: miceError } = useQuery({ ...miceQuery, refetchInterval: 3 * 60_000, refetchOnWindowFocus: true });
  const isLoading = mainLoading || miceLoading;
  // Apply expiry before every workspace consumer, including badges and calendars.
  const events = useMemo(
    () => combineWorkspaceEvents(retainedEvents, miceEvents, workspaceNow),
    [retainedEvents, miceEvents, workspaceNow],
  );
  const [selected, setSelected] = useState<Set<string>>(() => new Set(["cat:AI", "cat:Tech", "cat:Finance"]));
  const [query, setQuery] = useState("");
  const [when, setWhen] = useState<WhenFilter>(EMPTY_WHEN);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [view, setView] = useState<WorkspaceView>("list");
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [theme, setTheme] = useState<Theme>("paper");
  const [mobileView, setMobileView] = useState<MobileView>("feed");
  const searchRef = useRef<HTMLInputElement>(null);
  const filtersPanelRef = useRef<ComponentRef<typeof Panel>>(null);
  const [filtersCollapsed, setFiltersCollapsed] = useState(false);
  const [filtersBarHidden, setFiltersBarHidden] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      if (filtersPanelRef.current?.isCollapsed()) setFiltersCollapsed(true);
    });
    return () => cancelAnimationFrame(id);
  }, []);
  const isMobile = useIsMobile();
  const [freshOnly, setFreshOnly] = useState(false);
  const alerts = useNewEventAlerts(events, () => openFresh());

  useEffect(() => {
    const saved = window.localStorage.getItem("highsignal-theme") as Theme | null;
    if (saved && THEMES.some((item) => item.id === saved)) setTheme(saved);
  }, []);

  useEffect(() => {
    document.documentElement.dataset["theme"] = theme;
    document.documentElement.classList.toggle("dark", theme !== "paper");
    window.localStorage.setItem("highsignal-theme", theme);
  }, [theme]);

  const branches: Branch[] = useMemo(() => {
    const count = (fn: (e: EventRow) => boolean) => events.filter(fn).length;
    const tally = new Map<string, number>();
    for (const e of events)
      for (const t of new Set((e.tags ?? []).map((x) => x.toLowerCase())))
        tally.set(t, (tally.get(t) ?? 0) + 1);
    const tagCounts = [...tally]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 30);
    const mrtTally = new Map<string, number>();
    for (const e of events) {
      const mrt = nearestMrt(e);
      if (mrt) mrtTally.set(mrt, (mrtTally.get(mrt) ?? 0) + 1);
    }
    const mrtCounts = [...mrtTally].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    return [
      {
        id: "access",
        label: "Access & cost",
        children: ACCESS_FILTERS.map((a) => ({
          id: `access:${a.id}`,
          label: a.label,
          count: count((e) => matchesAccessFilter(e, [a.id])),
        })),
      },
      {
        id: "mrt",
        label: "MRT / Hub",
        children: mrtCounts.map(([station, n]) => ({
          id: `mrt:${station}`,
          label: station,
          count: n,
        })),
      },
      {
        id: "tag",
        label: "Tags",
        children: tagCounts.map(([t, n]) => ({ id: `tag:${t}`, label: `#${t}`, count: n })),
      },
      {
        id: "src",
        label: "Source",
        children: (["luma", "eventbrite", "meetup", "mice"] as const).map((s) => ({
          id: `src:${s}`,
          label: s === "luma" ? "Luma" : SOURCE_LABEL[s],
          count: count((e) => feedHasSource(e, s)),
          dot: SRC_DOT[s],
        })),
      },
    ];
  }, [events]);

  const filtered = useMemo(() => {
    const by = (p: string) =>
      [...selected].filter((s) => s.startsWith(`${p}:`)).map((s) => s.slice(p.length + 1));
    const cats = by("cat"),
      cities = by("city"),
      srcs = by("src"),
      tags = by("tag"),
      access = by("access"),
      mrts = by("mrt");
    const q = query.trim().toLowerCase();
    const rows = events.filter(
      (e) =>
        isActiveFeedEvent(e, workspaceNow) &&
        (!cats.length || cats.includes(e.category)) &&
        (!cities.length || cities.includes(e.city)) &&
        matchesWhen(e, when) &&
        matchesAccessFilter(e, access) &&
        (!mrts.length || (() => { const m = nearestMrt(e); return m !== null && mrts.includes(m); })()) &&
        (!tags.length || tags.some((t) => (e.tags ?? []).some((x) => x.toLowerCase() === t))) &&
        (!srcs.length || srcs.some((s) => feedHasSource(e, s))) &&
        matchesSearch(q, [e.title, e.summary, e.description, e.host_name, e.venue_name, e.address, e.category, e.ticket_price, nearestMrt(e), ...(e.why_go ?? []), ...(e.tags ?? [])]),
    );
    return rows.sort((a, b) => Date.parse(a.start_time) - Date.parse(b.start_time));
  }, [events, selected, query, when, workspaceNow]);

  const freshCount = useMemo(() => freshEvents(events, Infinity).length, [events]);
  function openFresh() {
    alerts.acknowledge();
    setFreshOnly(true);
    setSelected(new Set());
    setQuery("");
    setWhen(EMPTY_WHEN);
    setView("list");
    setMobileView("feed");
  }
  const active = filtered.find((e) => e.id === activeId) ?? filtered[0] ?? null;
  const clearSources = () =>
    setSelected((current) => new Set([...current].filter((id) => !id.startsWith("src:"))));
  const toggle = (id: string) =>
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const pickEvent = (id: string) => {
    setActiveId(id);
    if (isMobile) setMobileView("detail");
  };

  useEffect(() => {
    if (isMobile) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === "INPUT") {
        if (e.key === "Escape") (e.target as HTMLInputElement).blur();
        return;
      }
      const idx = active ? filtered.findIndex((x) => x.id === active.id) : -1;
      if (e.key === "j" || e.key === "ArrowDown") {
        e.preventDefault();
        const next = filtered[Math.min(idx + 1, filtered.length - 1)];
        if (next) setActiveId(next.id);
      }
      if (e.key === "k" || e.key === "ArrowUp") {
        e.preventDefault();
        const next = filtered[Math.max(idx - 1, 0)];
        if (next) setActiveId(next.id);
      }
      if (e.key === "/") {
        e.preventDefault();
        searchRef.current?.focus();
      }
      if (e.key === "o" && active) {
        const href = externalEventHref(active.source_url);
        if (href) window.open(href, "_blank", "noopener,noreferrer");
      }
      if (e.key === "g") setView((current) => (current === "list" ? "grid" : "list"));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [filtered, active, isMobile]);

  if (isMobile) {
    return (
      <div className="touch-workspace relative isolate flex h-dvh flex-col overflow-hidden bg-background text-foreground">
        <SkyTone />
        <MobileHeader
          query={query}
          setQuery={setQuery}
          searchRef={searchRef}
          theme={theme}
          setTheme={setTheme}
          alerts={alerts}
          freshCount={freshCount}
          freshActive={freshOnly}
          onFresh={openFresh}
        />
        {miceError && <p role="status" className="px-4 py-2 text-xs text-muted-foreground">MICE events temporarily unavailable.</p>}
        <main className="min-h-0 flex-1 overflow-y-auto pb-20">
          <AnimatePresence mode="wait" initial={false}>
            {mobileView === "feed" && (
              <div key="feed">
                <QuickFilters
                  selected={selected}
                  onToggle={toggle}
                  onOpen={() => setMobileView("filters")}
                  onClearSources={clearSources}
                  calendarActive={false}
                  onCalendar={() => setMobileView("calendar")}
                />
                <div className="flex items-center justify-between border-b border-border px-4 py-3 font-mono text-[11px] text-muted-foreground">
                  <span>{filtered.length} signals</span>
                  <LastScraped />
                </div>
                {freshOnly ? (
                  <FreshFeed
                    events={filtered}
                    active={active}
                    onSelect={pickEvent}
                    onExit={() => setFreshOnly(false)}
                    mobile
                            />
                ) : (
                  <>
                    {freshCount > 0 && (
                      <Button variant="ghost" className="mb-2 gap-2 text-primary" onClick={openFresh} tooltip={freshSummary(filtered)}>
                        <Sparkles className="size-4" /> New &amp; updated · {freshCount} <ArrowUpRight className="size-3" />
                      </Button>
                    )}
                    <EventFeed
                      events={filtered}
                      active={active}
                      isLoading={isLoading}
                      view="list"
                      onSelect={pickEvent}
                                  mobile
                    />
                  </>
                )}
              </div>
            )}
            {mobileView === "filters" && (
              <MobilePanel
                key="filters"
                title="Filter signals"
                onBack={() => setMobileView("feed")}
              >
                <WhenFilterPanel value={when} onChange={setWhen} />
                <BranchedMenu
                  branches={branches}
                  selected={selected}
                  onToggle={toggle}
                  onClear={() => setSelected(new Set())}
                  total={events.length}
                />
                <button
                  onClick={() => setMobileView("feed")}
                  className="mt-6 h-11 w-full rounded bg-primary text-sm font-semibold text-primary-foreground"
                >
                  Show {filtered.length} events
                </button>
              </MobilePanel>
            )}
            {mobileView === "calendar" && (
              <MobilePanel
                key="calendar"
                title="Events by date"
                onBack={() => setMobileView("feed")}
              >
                <DateCalendar
                  events={filtered}
                  selectedDate={selectedDate}
                  onSelectDate={setSelectedDate}
                  onSelectEvent={pickEvent}
                  mobile
                        />
                <SyncDrawer selected={selected} standalone />
              </MobilePanel>
            )}
            {mobileView === "status" && (
              <MobilePanel
                key="status"
                title="Scrape dashboard"
                onBack={() => setMobileView("feed")}
              >
                <div className="overflow-hidden rounded border border-border">
                  <Telemetry />
                </div>
              </MobilePanel>
            )}
            {mobileView === "detail" && active && (
              <div key={active.id}>
                <div className="sticky top-0 z-20 flex h-12 items-center border-b border-border bg-background/95 px-2 backdrop-blur">
                  <IconBtn label="Back to events" onClick={() => setMobileView("feed")}>
                    <ChevronLeft className="size-5" />
                  </IconBtn>
                  <span className="ml-2 font-mono text-[11px] uppercase text-muted-foreground">
                    Event brief
                  </span>
                </div>
                <Inspector e={active} mobile pool={events} onSelect={pickEvent} />
              </div>
            )}
          </AnimatePresence>
        </main>
        <MobileNav
          active={mobileView}
          onChange={setMobileView}
          filterCount={selected.size + (hasWhenFilter(when) ? 1 : 0)}
        />
      </div>
    );
  }

  return (
    <div className="relative isolate flex h-screen flex-col bg-background text-foreground">
      <SkyTone />
      {miceError && <p role="status" className="px-4 py-2 text-xs text-muted-foreground">MICE events temporarily unavailable.</p>}
      <header className="relative isolate grid shrink-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 overflow-hidden border-b border-border px-3 py-2 xl:h-14 xl:grid-cols-[auto_minmax(240px,1fr)_auto] xl:gap-4 xl:px-4 xl:py-0">
        <SingaporeSkyline />
        <div className="flex min-w-0 items-center gap-2.5">
          <Link to="/" reloadDocument aria-label="Event Hub SG — main events" className="flex min-w-0 items-center gap-2.5 rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring">
          <img
            src={logoMark}
            alt="Event Hub SG"
            className="h-9 w-11 shrink-0 object-contain xl:h-10 xl:w-12"
          />
          <span className="shrink-0 whitespace-nowrap text-[13px] font-semibold tracking-tight">
            Event Hub SG
          </span>
          </Link>
          <span className="hidden shrink-0 whitespace-nowrap font-mono text-[11px] text-muted-foreground xl:inline">/ events</span>
          <span className="hidden min-w-0 min-[900px]:block"><LastScraped /></span>
        </div>
        <div className="col-span-2 min-w-0 xl:col-span-1">
          <SearchField query={query} setQuery={setQuery} searchRef={searchRef} />
        </div>
        <div className="flex shrink-0 flex-wrap justify-end gap-1">
          <Button asChild variant="ghost" size="icon" className="size-8 rounded text-go hover:bg-go/10 hover:text-go" aria-label="Singapore MICE events"><Link to="/mice"><MiceMark/></Link></Button>
          <Button asChild variant="ghost" size="icon" className="size-8 rounded text-cat-finance hover:bg-cat-finance/10 hover:text-cat-finance" title="Analytics Studio" aria-label="Analytics Studio"><Link to="/analytics"><AnalyticsMark/></Link></Button>
          <Button asChild variant="ghost" size="icon" className="size-8 rounded text-cat-ai hover:bg-cat-ai/10 hover:text-cat-ai" title="Event archetypes" aria-label="Event archetypes"><Link to="/archetypes"><ArchetypesMark/></Link></Button>
          <div className="flex items-center rounded border border-border bg-secondary/40 p-0.5">
            <IconBtn label="List view" active={view === "list"} className="text-cat-tech hover:bg-cat-tech/10 hover:text-cat-tech" onClick={() => setView("list")}>
              <LayoutList className="size-4" />
            </IconBtn>
            <IconBtn label="Grid view" active={view === "grid"} className="text-cat-ai hover:bg-cat-ai/10 hover:text-cat-ai" onClick={() => setView("grid")}>
              <LayoutGrid className="size-4" />
            </IconBtn>
            <IconBtn label="Calendar view" active={view === "calendar"} className="text-go hover:bg-go/10 hover:text-go" onClick={() => setView("calendar")}>
              <CalendarDays className="size-4" />
            </IconBtn>
          </div>
          <LumaAccountControl />
          <FreshButton count={freshCount} active={freshOnly} onClick={openFresh} />
          <AlertBell alerts={alerts} />
          <ThemeMenu theme={theme} setTheme={setTheme} />
        </div>
      </header>
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="min-h-0 flex-1">
          <PanelGroup direction="horizontal" autoSaveId="hs-main">
            <Panel
              ref={filtersPanelRef}
              defaultSize={20}
              minSize={16}
              maxSize={28}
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
                      {selected.size + (hasWhenFilter(when) ? 1 : 0) > 0 && (
                        <span className="grid size-5 shrink-0 place-items-center rounded-full bg-primary font-mono text-[10px] font-semibold text-primary-foreground">
                          {selected.size + (hasWhenFilter(when) ? 1 : 0)}
                        </span>
                      )}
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
                  <div className="h-full overflow-y-auto p-4">
                    <div className="-mt-1 mb-1 flex items-center justify-between">
                      <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Filters</span>
                      <IconBtn label="Minimise filters" onClick={() => filtersPanelRef.current?.collapse()}>
                        <PanelLeftClose className="size-4" />
                      </IconBtn>
                    </div>
                    <WhenFilterPanel value={when} onChange={setWhen} />
                    <BranchedMenu
                      branches={branches}
                      selected={selected}
                      onToggle={toggle}
                      onClear={() => setSelected(new Set())}
                      total={events.length}
                    />
                    <SyncDrawer selected={selected} />
                    <Shortcuts />
                  </div>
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
            </Panel>
            <Handle />
            <Panel defaultSize={48} minSize={30} className="flex flex-col bg-gridlines">
              <QuickFilters
                selected={selected}
                onToggle={toggle}
                onClearSources={clearSources}
                desktop
                calendarActive={view === "calendar"}
                onCalendar={() => setView(view === "calendar" ? "list" : "calendar")}
              />
              <div className="flex h-9 shrink-0 items-center justify-between gap-2 border-b border-border bg-background/90 px-4 font-mono text-[11px] text-muted-foreground backdrop-blur">
                <span className="flex min-w-0 items-center gap-2">
                  {filtered.length} events ·{" "}
                  {view === "calendar"
                    ? "grouped by date"
                    : "earliest first"}
                </span>
                <span className="shrink-0">j/k move · o RSVP</span>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto p-3">
                {view === "calendar" ? (
                  <DateCalendar
                    events={filtered}
                    selectedDate={selectedDate}
                    onSelectDate={setSelectedDate}
                    onSelectEvent={pickEvent}
                            />
                ) : freshOnly ? (
                  <FreshFeed
                    events={filtered}
                    active={active}
                    onSelect={pickEvent}
                    onExit={() => setFreshOnly(false)}
                            />
                ) : (
                  <>
                    {freshCount > 0 && (
                      <Button variant="ghost" className="mb-2 gap-2 text-primary" onClick={openFresh} tooltip={freshSummary(filtered)}>
                        <Sparkles className="size-4" /> New &amp; updated · {freshCount} <ArrowUpRight className="size-3" />
                      </Button>
                    )}
                    <EventFeed
                      events={filtered}
                      active={active}
                      isLoading={isLoading}
                      view={view}
                      onSelect={pickEvent}
                                />
                  </>
                )}
              </div>
            </Panel>
            <Handle />
            <Panel defaultSize={32} minSize={24} className="min-h-0 bg-background">
              <div className="h-full min-h-0 overflow-y-auto overscroll-contain" role="region" aria-label="Event details">
              <AnimatePresence mode="wait">
                {active ? <Inspector key={active.id} e={active} pool={events} onSelect={pickEvent} /> : null}
              </AnimatePresence>
              </div>
            </Panel>
          </PanelGroup>
        </div>
        <div className="max-h-[40vh] shrink-0 overflow-y-auto border-t border-border">
          <Telemetry />
        </div>
      </div>
    </div>
  );
}

/** Permanent header button opening the New & updated page; badge shows how many. */
function FreshButton({
  count,
  active,
  onClick,
  compact,
}: {
  count: number;
  active: boolean;
  onClick: () => void;
  compact?: boolean;
}) {
  return (
    <Button
      variant="ghost"
      onClick={onClick}
      aria-label="New & updated events"
      tooltip="New, changed and merged events from the last 48 hours."
      className={cn(
        "relative flex h-8 items-center gap-1.5 rounded border px-2 font-mono text-[11px] uppercase transition-colors",
        active
          ? "border-primary bg-primary text-primary-foreground"
          : "border-border hover:bg-secondary",
      )}
    >
      <Sparkles className="size-4" />
      {!compact && <span>New</span>}
      {count > 0 && (
        <span
          className={cn(
            "grid min-w-4 place-items-center rounded-full px-1 text-[9px] font-bold",
            active ? "bg-primary-foreground text-primary" : "bg-primary text-primary-foreground",
          )}
        >
          {count}
        </span>
      )}
    </Button>
  );
}

function AlertBell({ alerts }: { alerts: { enabled: boolean; toggle: () => void } }) {
  return (
    <Button variant="ghost" size="icon"
      onClick={alerts.toggle}
      aria-label={alerts.enabled ? "Turn off new event alerts" : "Notify me about new events"}
      tooltip={alerts.enabled ? "Turn off browser alerts for new events." : "Enable browser alerts for new Singapore events."}
      className={cn(
        "grid size-8 place-items-center rounded border transition-colors",
        alerts.enabled
          ? "border-primary/50 bg-primary/15 text-primary"
          : "border-border text-muted-foreground hover:text-foreground",
      )}
    >
      {alerts.enabled ? <BellRing className="size-4" /> : <Bell className="size-4" />}
    </Button>
  );
}

function MobileHeader({
  query,
  setQuery,
  searchRef,
  theme,
  setTheme,
  alerts,
  freshCount,
  freshActive,
  onFresh,
}: {
  query: string;
  setQuery: (value: string) => void;
  searchRef: React.RefObject<HTMLInputElement | null>;
  theme: Theme;
  setTheme: (theme: Theme) => void;
  alerts: { enabled: boolean; toggle: () => void };
  freshCount: number;
  freshActive: boolean;
  onFresh: () => void;
}) {
  return (
    <header className="relative isolate shrink-0 overflow-hidden border-b border-border bg-background/95 px-3 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] backdrop-blur">
      <SingaporeSkyline />
      <div className="mb-2 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1">
        <div className="flex min-w-0 items-center gap-2">
          <Link to="/" reloadDocument aria-label="Event Hub SG — main events" className="flex min-w-0 items-center gap-2 rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring">
          <img
            src={logoMark}
            alt="Event Hub SG"
            className="h-8 w-10 shrink-0 object-contain"
          />
          <span className="truncate text-sm font-semibold tracking-tight">Event Hub SG</span>
          </Link>
          <span className="hidden shrink-0 font-mono text-[10px] text-muted-foreground min-[380px]:inline">LIVE</span>
        </div>
        <div className="col-span-2 flex min-w-0 items-center justify-between gap-1">
          <Button asChild variant="ghost" size="icon" className="h-7 w-7 rounded text-go hover:bg-go/10 hover:text-go" aria-label="Singapore MICE events"><Link to="/mice"><MiceMark/></Link></Button>
          <Button asChild variant="ghost" size="icon" className="h-7 w-7 rounded text-cat-finance hover:bg-cat-finance/10 hover:text-cat-finance" title="Analytics Studio" aria-label="Analytics Studio"><Link to="/analytics"><AnalyticsMark/></Link></Button>
          <Button asChild variant="ghost" size="icon" className="h-7 w-7 rounded text-cat-ai hover:bg-cat-ai/10 hover:text-cat-ai" title="Event archetypes" aria-label="Event archetypes"><Link to="/archetypes"><ArchetypesMark/></Link></Button>
          <LumaAccountControl compact />
          <FreshButton count={freshCount} active={freshActive} onClick={onFresh} compact />
          <AlertBell alerts={alerts} />
          <ThemeMenu theme={theme} setTheme={setTheme} />
        </div>
      </div>
      <SearchField query={query} setQuery={setQuery} searchRef={searchRef} mobile />
    </header>
  );
}

function SearchField({
  query,
  setQuery,
  searchRef,
  mobile,
}: {
  query: string;
  setQuery: (value: string) => void;
  searchRef: React.RefObject<HTMLInputElement | null>;
  mobile?: boolean;
}) {
  return (
    <div className={cn("relative", mobile && "w-full")}>
      <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
      <input
        ref={searchRef}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        title="Searches titles, hosts, venues, tags and full descriptions — try a speaker or company"
        placeholder="Search events, speakers, companies"
        className={cn(
          "w-full rounded border border-input bg-secondary/60 pl-9 pr-9 font-mono text-xs outline-none transition-colors placeholder:text-muted-foreground focus:border-ring",
          mobile ? "h-10" : "h-8",
        )}
      />
      {!mobile && (
        <kbd className="absolute right-2 top-1/2 -translate-y-1/2 rounded border border-border px-1 font-mono text-[10px] text-muted-foreground">
          /
        </kbd>
      )}
    </div>
  );
}

function ThemeMenu({ theme, setTheme }: { theme: Theme; setTheme: (theme: Theme) => void }) {
  const [open, setOpen] = useState(false);
  const anchorRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; right: number } | null>(null);

  const toggle = () => {
    if (!open && anchorRef.current) {
      const rect = anchorRef.current.getBoundingClientRect();
      setPos({ top: rect.bottom + 6, right: Math.max(8, window.innerWidth - rect.right) });
    }
    setOpen((value) => !value);
  };

  return (
    <div ref={anchorRef}>
      <IconBtn label="Choose theme" onClick={toggle}>
        <Palette className="size-4" />
      </IconBtn>
      {open && pos && createPortal(
        <>
          <button
            aria-hidden
            tabIndex={-1}
            className="fixed inset-0 z-40 cursor-default"
            onClick={() => setOpen(false)}
          />
          <div
            className="fixed z-50 w-36 overflow-hidden rounded border border-border bg-popover p-1 shadow-xl"
            style={{ top: pos.top, right: pos.right }}
          >
          {THEMES.map((item) => (
            <button
              key={item.id}
              onClick={() => {
                setTheme(item.id);
                setOpen(false);
              }}
              className={cn(
                "flex w-full items-center gap-2 rounded px-2 py-2 text-left text-xs hover:bg-secondary",
                theme === item.id && "bg-accent text-accent-foreground",
              )}
            >
              <span className={cn("size-3 rounded-full border border-border", item.swatch)} />
              {item.label}
              {theme === item.id && <Check className="ml-auto size-3" />}
            </button>
          ))}
          </div>
        </>,
        document.body,
      )}
    </div>
  );
}

function QuickFilters({
  selected,
  onToggle,
  onOpen,
  onClearSources,
  desktop,
  calendarActive,
  onCalendar,
}: {
  selected: Set<string>;
  onToggle: (id: string) => void;
  onOpen?: () => void;
  onClearSources: () => void;
  desktop?: boolean;
  calendarActive: boolean;
  onCalendar: () => void;
}) {
  const sources = ["luma", "eventbrite", "meetup", "mice"] as const;
  const allSources = !sources.some((source) => selected.has(`src:${source}`));
  const base =
    "h-auto min-w-0 shrink-0 inline-flex items-center gap-1 rounded-full border px-2 py-1 font-mono text-[12px] sm:px-2.5 sm:text-[13px] font-semibold transition-all active:scale-95 [&_svg]:size-4";
  return (
    <div
      className={cn(
        "border-b border-border",
        desktop ? "px-1.5 py-1" : "px-2 py-1",
      )}
    >
      <div className="flex flex-wrap items-center gap-1">
        <Button variant="ghost"
          onClick={onClearSources}
          className={cn(
            base,
            allSources
              ? "border-primary bg-primary text-primary-foreground"
              : "border-border bg-card text-muted-foreground",
          )}
        >
          All platforms
        </Button>
        {sources.map((source) => {
          const on = selected.has(`src:${source}`);
          return (
            <Button variant="ghost"
              key={source}
              aria-pressed={on}
              onClick={() => onToggle(`src:${source}`)}
              className={cn(
                base,
                on
                  ? "border-primary bg-primary/15 text-primary"
                  : "border-border bg-card text-muted-foreground",
              )}
            >
              {source === "mice" ? (
                <MiceMark className="size-3.5" />
              ) : (
                <span className={cn("size-1.5 rounded-full", SRC_DOT[source])} />
              )}
              {SOURCE_LABEL[source]}
              {on && <Check className="size-3" />}
            </Button>
          );
        })}
      </div>
      <div className="mt-1 flex flex-wrap items-center gap-1">
        <Button variant="ghost"
          onClick={onCalendar}
          aria-pressed={calendarActive}
          title="Calendar view"
          className={cn(
            base,
            calendarActive
              ? "border-go bg-go/15 text-go"
              : "border-border bg-card text-muted-foreground hover:border-foreground/30 hover:text-foreground",
          )}
        >
          <CalendarDays className="size-3.5" />
          Calendar
          {calendarActive && <Check className="size-3" />}
        </Button>
        <Link
          to="/analytics"
          title="Analytics studio"
          className={cn(
            base,
            "border-border bg-card text-muted-foreground hover:border-foreground/30 hover:text-foreground",
          )}
        >
          <AnalyticsMark className="size-3.5 text-primary" />
          Analytics
        </Link>
        <Link
          to="/archetypes"
          title="Event archetypes field guide"
          className={cn(
            base,
            "border-border bg-card text-muted-foreground hover:border-foreground/30 hover:text-foreground",
          )}
        >
          <ArchetypesMark className="size-3.5 text-cat-ai" />
          Archetypes
        </Link>
        <Link
          to="/map"
          title="Venue map by district"
          className={cn(
            base,
            "border-border bg-card text-muted-foreground hover:border-foreground/30 hover:text-foreground",
          )}
        >
          <ClusterMark id="other" className="size-3.5 text-cat-tech" />
          Map
        </Link>
        {!desktop && onOpen && (
          <Button variant="ghost"
            onClick={onOpen}
            className={cn(base, "border-border bg-card text-muted-foreground")}
          >
            <SlidersHorizontal className="size-3" />
            More{selected.size > 0 && <span className="text-primary">{selected.size}</span>}
          </Button>
        )}
      </div>
    </div>
  );
}

function MobileNav({
  active,
  onChange,
  filterCount,
}: {
  active: MobileView;
  onChange: (view: MobileView) => void;
  filterCount: number;
}) {
  const items: { id: MobileView; label: string; icon: React.ReactNode }[] = [
    { id: "feed", label: "Discover", icon: <Radio className="size-5" /> },
    { id: "filters", label: "Filters", icon: <SlidersHorizontal className="size-5" /> },
    { id: "calendar", label: "Calendar", icon: <CalendarPlus className="size-5" /> },
    { id: "status", label: "Status", icon: <Activity className="size-5" /> },
  ];
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 grid h-[calc(4rem+env(safe-area-inset-bottom))] grid-cols-4 border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
      {items.map((item) => (
        <button
          key={item.id}
          onClick={() => onChange(item.id)} aria-current={active === item.id ? "page" : undefined}
          className={cn(
            "relative flex flex-col items-center justify-center gap-1 font-mono text-[10px]",
            active === item.id ? "text-primary" : "text-muted-foreground",
          )}
        >
          {item.icon}
          {item.label}
          {item.id === "filters" && filterCount > 0 && (
            <span className="absolute left-[55%] top-2 grid size-4 place-items-center rounded-full bg-primary text-[9px] text-primary-foreground">
              {filterCount}
            </span>
          )}
        </button>
      ))}
    </nav>
  );
}

function MobilePanel({
  title,
  onBack,
  children,
}: {
  title: string;
  onBack: () => void;
  children: React.ReactNode;
}) {
  return (
    <section className="min-h-full p-4">
      <div className="mb-5 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2">
        <IconBtn label="Back" onClick={onBack}>
          <ChevronLeft className="size-5" />
        </IconBtn>
        <h1 className="truncate text-base font-semibold">{title}</h1>
        <span />
      </div>
      {children}
    </section>
  );
}

function EventFeed({
  events,
  active,
  isLoading,
  view,
  onSelect,
  mobile,
}: {
  events: EventRow[];
  active: EventRow | null;
  isLoading: boolean;
  view: "list" | "grid";
  onSelect: (id: string) => void;
  mobile?: boolean;
}) {
  const now = useNow();
  const today = singaporeDayKey(now);
  const dayCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const e of events) {
      const day = sgDay(e.start_time);
      if (!counts.has(day)) counts.set(day, countEventsOnDay(events, day));
    }
    return counts;
  }, [events]);
  if (isLoading)
    return (
      <div className={cn("space-y-2", mobile && "p-4")}>
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="h-28 animate-pulse rounded border border-border bg-card" />
        ))}
      </div>
    );
  if (!events.length)
    return (
      <div className="grid h-64 place-items-center px-6 text-center font-mono text-xs text-muted-foreground">
        No events match these filters.
      </div>
    );
  return (
    <div
      className={cn(
        view === "grid"
          ? "grid grid-cols-[repeat(auto-fill,minmax(270px,1fr))] gap-2"
          : mobile
            ? "divide-y divide-border"
            : "space-y-2",
      )}
    >
      {events.map((event, i) => (
        <Fragment key={event.id}>
        {(i === 0 || sgDay(events[i - 1]!.start_time) !== sgDay(event.start_time)) && <DateRibbon iso={event.start_time} mobile={mobile === true} count={dayCounts.get(sgDay(event.start_time)) ?? 0} today={sgDay(event.start_time) === today} />}
        <EventCard
          e={event}
          active={active?.id === event.id}
          onClick={() => onSelect(event.id)}
          mobile={mobile === true}
        />
        </Fragment>
      ))}
    </div>
  );
}

/** Full page of every new, updated or merged event from the last 48h. */
function FreshFeed({
  events,
  active,
  onSelect,
  onExit,
  mobile,
}: {
  events: EventRow[];
  active: EventRow | null;
  onSelect: (id: string) => void;
  onExit: () => void;
  mobile?: boolean;
}) {
  const fresh = freshEvents(events, Infinity);
  const bySource = freshBySource(fresh);
  return (
    <section className={cn(mobile && "px-3 py-3")}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <Button
          variant="outline"
          onClick={onExit}
          className="flex h-8 items-center gap-1 rounded border border-border px-2 font-mono text-[11px] uppercase hover:bg-secondary"
        >
          <ChevronLeft className="size-4" /> All events
        </Button>
        <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
          New &amp; updated · 48h · {fresh.length} · earliest first
        </span>
      </div>
      {bySource.length > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 rounded border border-border bg-card px-2 py-1.5 font-mono text-[10px] uppercase tracking-wider">
          <span className="text-muted-foreground">By source</span>
          {bySource.map((s) => (
            <span key={s.source} className="inline-flex items-center gap-1.5">
              <span className={cn("size-1.5 rounded-full", SRC_DOT[s.source])} />
              <span className="text-foreground">{SOURCE_LABEL[s.source]}</span>
              <span className="font-semibold text-foreground">{s.total}</span>
              <span className="text-muted-foreground">
                ({s.new} new · {s.updated} upd)
              </span>
            </span>
          ))}
        </div>
      )}
      {!fresh.length && (
        <p className="py-10 text-center font-mono text-xs text-muted-foreground">
          Nothing new or updated in the last 48 hours.
        </p>
      )}
      <div className={cn(mobile ? "space-y-1" : "space-y-2")}>
        {fresh.map(({ e, kind }) => (
          <EventCard
            key={`all-fresh-${e.id}`}
            e={e}
            active={active?.id === e.id}
            onClick={() => onSelect(e.id)}
            mobile={mobile === true}
            fresh={kind}
          />
        ))}
      </div>
    </section>
  );
}

/** Calendar cells are built at UTC noon so keys always match Singapore-day groups. */
function dayKey(d: Date) {
  return d.toISOString().slice(0, 10);
}

/** Week or month grid with navigation; cells shaded by event count. */
function CalendarGrid({
  groups,
  today,
  activeDate,
  onSelectDate,
}: {
  groups: [string, EventRow[]][];
  today: string;
  activeDate: string | null;
  onSelectDate: (date: string) => void;
}) {
  const [mode, setMode] = useState<"week" | "month">("month");
  const [offset, setOffset] = useState(0);
  const byDay = useMemo(() => new Map(groups), [groups]);
  const max = Math.max(1, ...groups.map(([, i]) => i.length));
  const base = new Date(`${today}T12:00:00Z`);
  let cells: (Date | null)[] = [];
  let label = "";
  if (mode === "week") {
    const start = new Date(base);
    start.setUTCDate(start.getUTCDate() - ((start.getUTCDay() + 6) % 7) + offset * 7);
    cells = Array.from({ length: 7 }, (_, i) => new Date(start.getTime() + i * 86400_000));
    const end = cells[6] ?? start;
    label = `${start.toLocaleDateString("en-SG", { timeZone: "UTC", day: "numeric", month: "short" })} – ${end.toLocaleDateString("en-SG", { timeZone: "UTC", day: "numeric", month: "short" })}`;
  } else {
    const first = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() + offset, 1, 12));
    const lead = (first.getUTCDay() + 6) % 7;
    const daysIn = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
    cells = [
      ...Array.from({ length: lead }, () => null),
      ...Array.from({ length: daysIn }, (_, i) => new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), i + 1, 12))),
    ];
    label = first.toLocaleDateString("en-SG", { timeZone: "UTC", month: "long", year: "numeric" });
  }
  const shade = (n: number) => {
    if (!n) return "bg-muted/40 text-muted-foreground";
    const r = n / max;
    if (r > 0.75) return "bg-primary/20 text-foreground";
    if (r > 0.5) return "bg-primary/15 text-foreground";
    if (r > 0.25) return "bg-primary/10 text-foreground";
    return "bg-primary/5 text-foreground";
  };
  const tab = (m: "week" | "month") => (
    <button
      onClick={() => {
        setMode(m);
        setOffset(0);
      }}
      aria-pressed={mode === m}
      className={cn(
        "h-6 rounded-sm px-2 font-mono text-[10px] uppercase",
        mode === m ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
      )}
    >
      {m}
    </button>
  );
  return (
    <div className="mb-4 rounded border border-border bg-card p-2">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex rounded border border-border p-0.5">
          {tab("week")}
          {tab("month")}
        </div>
        <div className="flex items-center gap-1 font-mono text-[11px]">
          <button aria-label="Previous" onClick={() => setOffset((o) => o - 1)} className="rounded px-1.5 hover:bg-secondary">‹</button>
          <button onClick={() => setOffset(0)} className="min-w-28 text-center font-semibold">{label}</button>
          <button aria-label="Next" onClick={() => setOffset((o) => o + 1)} className="rounded px-1.5 hover:bg-secondary">›</button>
        </div>
      </div>
      <div className="grid grid-cols-7 gap-1">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((w) => (
          <span key={w} className="text-center font-mono text-[9px] uppercase text-muted-foreground">{w}</span>
        ))}
        {cells.map((d, i) => {
          if (!d) return <span key={`pad-${i}`} />;
          const key = dayKey(d);
          const items = byDay.get(key) ?? [];
          return (
            <Button variant="ghost" tooltip={null}
              key={key}
              onClick={() => onSelectDate(key)}
              aria-pressed={key === activeDate}
              title={`${d.toDateString()}: ${items.length} events`}
              className={cn(
                "min-w-0 flex-col items-center rounded-sm whitespace-normal leading-none gap-0.5 px-1 py-1 transition-colors",
                mode === "week" ? "h-auto min-h-28 justify-start gap-1 p-1.5" : "h-12 justify-center",
                shade(items.length),
                key === activeDate && "ring-2 ring-ring",
                key === today && "outline outline-1 outline-foreground/40",
                key < today && "opacity-50",
              )}
            >
              <span className="text-[11px] font-semibold">{d.getUTCDate()}</span>
              <span className="font-mono text-[8px] opacity-80">{items.length || ""}</span>
              <CalendarDensityDots events={items} />
              {mode === "week" &&
                items.slice(0, 3).map((e) => (
                  <span key={e.id} className="line-clamp-2 w-full text-left text-[9px] leading-tight opacity-90">
                    {e.title}
                  </span>
                ))}
              {mode === "week" && items.length > 3 && (
                <span className="font-mono text-[8px] opacity-80">+{items.length - 3}</span>
              )}
            </Button>
          );
        })}
      </div>
    </div>
  );
}

function eventDateKey(value: string) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Singapore",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(value));
}

/** Month-style grid of upcoming days, shaded by how many events fall on each day. */
function BusyDaysHeatmap({
  days,
  activeDate,
  onSelectDate,
}: {
  days: [string, EventRow[]][];
  activeDate: string | null;
  onSelectDate: (date: string) => void;
}) {
  if (!days.length) return null;
  const max = Math.max(1, ...days.map(([, items]) => items.length));
  const busiest = days.reduce((a, b) => (b[1].length > a[1].length ? b : a));
  const firstKey = days[0]?.[0] ?? busiest[0];
  const lead = (new Date(`${firstKey}T12:00:00`).getDay() + 6) % 7; // Monday-first
  const shade = (n: number) => {
    if (!n) return "bg-muted/40 text-muted-foreground";
    const r = n / max;
    if (r > 0.75) return "bg-primary text-primary-foreground";
    if (r > 0.5) return "bg-primary/70 text-primary-foreground";
    if (r > 0.25) return "bg-primary/40 text-foreground";
    return "bg-primary/20 text-foreground";
  };
  return (
    <div className="mb-4 rounded border border-border bg-card p-2">
      <div className="mb-2 flex items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-wide text-muted-foreground">
        <span>Busiest days</span>
        <span>
          Peak: {new Date(`${busiest[0]}T12:00:00`).toLocaleDateString("en-SG", { weekday: "short", day: "numeric", month: "short" })} · {busiest[1].length}
        </span>
      </div>
      <div className="grid grid-cols-7 gap-1">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((w) => (
          <span key={w} className="text-center font-mono text-[9px] uppercase text-muted-foreground">{w}</span>
        ))}
        {Array.from({ length: lead }, (_, i) => <span key={`pad-${i}`} />)}
        {days.map(([key, items]) => {
          const date = new Date(`${key}T12:00:00`);
          return (
            <button
              key={key}
              onClick={() => onSelectDate(key)}
              aria-pressed={key === activeDate}
              title={`${date.toDateString()}: ${items.length} events`}
              className={cn(
                "flex h-9 flex-col items-center justify-center rounded-sm leading-none transition-transform hover:scale-105",
                shade(items.length),
                key === activeDate && "ring-2 ring-ring",
              )}
            >
              <span className="text-[11px] font-semibold">{date.getDate()}</span>
              <span className="font-mono text-[8px] opacity-80">{items.length || ""}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function DateCalendar({
  events,
  selectedDate,
  onSelectDate,
  onSelectEvent,
  mobile,
}: {
  events: EventRow[];
  selectedDate: string | null;
  onSelectDate: (date: string) => void;
  onSelectEvent: (id: string) => void;
  mobile?: boolean;
}) {
  const [upcomingOnly, setUpcomingOnly] = useState(true);
  const today = sgToday();
  const groups = useMemo(() => {
    const grouped = new Map<string, EventRow[]>();
    events.forEach((event) => {
      const key = eventDateKey(event.start_time);
      grouped.set(key, [...(grouped.get(key) ?? []), event]);
    });
    return [...grouped.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [events]);
  const pastGroups = groups.filter(([key]) => key < today);
  // Fill every day from today through the last event, so the strip always
  // starts at today even when some days have no events.
  const upcomingGroups = useMemo(() => {
    const byDay = new Map(groups.filter(([key]) => key >= today));
    const last = groups[groups.length - 1]?.[0];
    if (!last || last < today) return [] as [string, EventRow[]][];
    const days: [string, EventRow[]][] = [];
    const cursor = new Date(`${today}T12:00:00Z`);
    const end = new Date(`${last}T12:00:00Z`);
    while (cursor <= end) {
      const key = cursor.toISOString().slice(0, 10);
      days.push([key, byDay.get(key) ?? []]);
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
    return days;
  }, [groups, today]);
  const visible = upcomingOnly && upcomingGroups.length ? upcomingGroups : groups;
  const activeDate = selectedDate ?? visible[0]?.[0] ?? null;
  const dayEvents = groups.find(([key]) => key === activeDate)?.[1] ?? [];
  if (!groups.length)
    return (
      <div className="grid h-64 place-items-center text-center font-mono text-xs text-muted-foreground">
        No event dates match these filters.
      </div>
    );
  const dayChip = ([key, items]: [string, EventRow[]]) => {
    const date = new Date(`${key}T12:00:00Z`);
    const activeDay = key === activeDate;
    const past = key < today;
    return (
      <Button variant="ghost" tooltip={null}
        key={key}
        onClick={() => onSelectDate(key)}
        aria-pressed={activeDay}
        className={cn(
          "grid h-auto min-w-16 shrink-0 gap-0.5 rounded border px-2 py-2 text-center transition-colors",
          activeDay
            ? "border-primary bg-primary/10 text-foreground"
            : "border-border bg-card hover:border-foreground/30",
          past && !activeDay && "opacity-50",
        )}
      >
        <span className="font-mono text-[9px] uppercase opacity-75">
          {date.toLocaleDateString("en-SG", { timeZone: "UTC", weekday: "short" })}
        </span>
        <span className="text-xl font-semibold leading-none">{date.getUTCDate()}</span>
        <span className="font-mono text-[9px] uppercase opacity-75">
          {date.toLocaleDateString("en-SG", { timeZone: "UTC", month: "short" })}
        </span>
        <span className="mt-1 font-mono text-[9px]">
          {items.length} {items.length === 1 ? "event" : "events"}
        </span>
        <CalendarDensityDots events={items} />
      </Button>
    );
  };
  return (
    <section aria-label="Event calendar" className={cn("min-w-0", mobile && "-mx-1")}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
          {upcomingGroups.length} upcoming · {pastGroups.length} past
        </span>
        <button
          onClick={() => setUpcomingOnly((v) => !v)}
          aria-pressed={upcomingOnly}
          className={cn(
            "flex h-7 shrink-0 items-center gap-1.5 rounded border px-2 font-mono text-[10px] uppercase tracking-wide transition-colors",
            upcomingOnly
              ? "border-primary bg-primary text-primary-foreground"
              : "border-border text-muted-foreground hover:text-foreground",
          )}
        >
          Upcoming only
        </button>
      </div>
      <CalendarGrid groups={groups} today={today} activeDate={activeDate} onSelectDate={onSelectDate} />
      <div className="mb-4 flex gap-2 overflow-x-auto pb-2 [scrollbar-width:none]">
        {!upcomingOnly && pastGroups.length > 0 && (
          <span className="flex shrink-0 items-center font-mono text-[9px] uppercase tracking-widest text-muted-foreground">
            Past
          </span>
        )}
        {!upcomingOnly && pastGroups.map(dayChip)}
        {!upcomingOnly && pastGroups.length > 0 && upcomingGroups.length > 0 && (
          <span className="flex shrink-0 items-center border-l border-border pl-2 font-mono text-[9px] uppercase tracking-widest text-primary">
            Upcoming
          </span>
        )}
        {upcomingGroups.map(dayChip)}
      </div>
      {activeDate && (
        <div className="mb-3 flex items-end justify-between border-b border-border pb-2">
          <div>
            <p className="font-mono text-[9px] uppercase text-muted-foreground">Selected day</p>
            <h2 className="text-base font-semibold">
              {new Date(`${activeDate}T12:00:00Z`).toLocaleDateString("en-SG", {
                timeZone: "UTC",
                weekday: "long",
                month: "long",
                day: "numeric",
              })}
            </h2>
          </div>
          <span className="font-mono text-[10px] text-muted-foreground">
            {dayEvents.length} listed
          </span>
        </div>
      )}
      <div className={cn(mobile ? "divide-y divide-border" : "space-y-2")}>
        {dayEvents.map((event) => (
          <EventCard
            key={event.id}
            e={event}
            active={false}
            onClick={() => onSelectEvent(event.id)}
            mobile={mobile === true}
                />
        ))}
      </div>
    </section>
  );
}

function Handle() {
  return <PanelSlider />;
}
function IconBtn({
  children,
  label,
  onClick,
  active,
  className,
}: {
  children: React.ReactNode;
  label: string;
  onClick: () => void;
  active?: boolean;
  className?: string;
}) {
  return (
    <Button variant="ghost" size="icon"
      aria-label={label}
      aria-pressed={active}
      title={label}
      onClick={onClick}
      className={cn("grid size-8 shrink-0 place-items-center rounded text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring", className, active && "bg-current/10 ring-1 ring-current")}
    >
      {children}
    </Button>
  );
}

function EventCard({
  e,
  active,
  onClick,
  mobile,
  fresh,
}: {
  e: EventRow;
  active: boolean;
  onClick: () => void;
  mobile?: boolean;
  fresh?: "new" | "updated";
}) {
  const d = fmtDate(e.start_time);
  const now = useNow();
  const [expanded, setExpanded] = useState(false);
  const hoverMotion = mobile ? {} : { whileHover: { y: -1 } };
  const openLink = (event: React.MouseEvent<HTMLAnchorElement>) => event.stopPropagation();
  return (
    <motion.article
      id={`ev-${e.id}`}
      role="button"
      tabIndex={0}
      aria-selected={active}
      aria-expanded={expanded}
      onClick={() => { onClick(); setExpanded((v) => !v); }}
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget) return;
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onClick();
          setExpanded((v) => !v);
        }
      }}
      {...hoverMotion}
      transition={{ type: "spring", stiffness: 350, damping: 28 }}
      className={cn(
        "group grid w-full cursor-pointer grid-cols-[96px_minmax(0,1fr)] gap-3 text-left transition-[border-color,box-shadow,background-color] focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring sm:grid-cols-[112px_minmax(0,1fr)]",
        mobile
          ? "border-l-2 border-transparent bg-background px-3 py-3 active:bg-secondary"
          : "rounded border bg-card p-2.5",
        !mobile && !active && "border-border",
        !mobile && (e.is_mice ? MICE_GLOW : CAT_GLOW[e.category]),
        active && !mobile && (e.is_mice ? MICE_GLOW_ACTIVE : CAT_GLOW_ACTIVE[e.category]),
        active && mobile && cn("bg-secondary/40", e.is_mice ? "border-l-glow-mice" : CAT_EDGE[e.category]),
        !e.is_mice && isEventToday(e, now) && "bg-event-today active:bg-event-today",
        e.is_mice && miceStartingSoon(e, now) && "bg-event-soon active:bg-event-soon",
      )}
    >
      <EventThumbnail e={e} />
      <div className="min-w-0">
        <div className="mb-1 flex min-w-0 flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 flex-wrap items-center gap-1">
            <span
              title={`Imported from ${SOURCE_LABEL[e.primary_source]}${Object.keys(e.additional_links ?? {}).length ? ` · also on ${Object.keys(e.additional_links).map((k) => SOURCE_LABEL[k as keyof typeof SOURCE_LABEL] ?? k).join(", ")}` : ""}`}
              className="inline-flex items-center gap-1 rounded-sm border border-border bg-secondary px-1.5 py-px font-mono text-[9px] font-semibold uppercase tracking-wider text-foreground"
            >
              {e.primary_source === "mice" ? (
                <MiceMark className="size-3" />
              ) : (
                <span className={cn("size-1.5 rounded-full", SRC_DOT[e.primary_source])} />
              )}
              {SOURCE_LABEL[e.primary_source]}
              {Object.keys(e.additional_links ?? {}).length > 0 && (
                <span className="font-normal text-muted-foreground">+{Object.keys(e.additional_links).length}</span>
              )}
            </span>
            {fresh && (
              <span
                className={cn(
                  "inline-flex items-center rounded-sm px-1.5 py-px font-mono text-[9px] font-semibold uppercase tracking-wider",
                  fresh === "new" ? "bg-go/20 text-go" : "bg-primary/15 text-primary",
                )}
              >
                {fresh === "new" ? "New" : "Updated"}
              </span>
            )}
            {e.is_approval_required && <ApprovalPill />}
            <LiveBeacon e={e} now={now} />
            {e.is_mice && (
              <Countdown start={e.start_time} now={now} />
            )}
          </div>
          <span className="inline-flex min-w-0 flex-wrap items-center gap-1 font-mono text-[9px] text-muted-foreground">
            {d.fullDay.toUpperCase()} {d.date.toUpperCase()} · <FeedTime e={e} /> SGT
          </span>
        </div>
        <div className="flex items-center gap-2">
          <div
            className={cn(
              "min-w-0 flex-1 font-semibold leading-snug",
              mobile ? "line-clamp-2 text-[13px]" : "truncate text-[13px]",
            )}
          >
            {e.title}
          </div>
          <LumaStatusDot event={e} />
        </div>
        <p className="mt-0.5 line-clamp-1 text-[11px] text-muted-foreground">{e.summary}</p>
        <div className="mt-1 flex min-w-0 flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
          <MapPin className="size-3 shrink-0" />
          <span className="min-w-0 break-words">{e.venue_name || e.address || "Venue TBA"}</span>
          <MrtBadge e={e} />
        </div>
        {e.tags?.length ? (
          <div className="mt-1.5 flex flex-wrap gap-1">
            {e.tags.slice(0, 3).map((t) => (
              <TagPill key={t} tag={t} size="xs" />
            ))}
          </div>
        ) : null}
        <div className="mt-2 flex flex-wrap items-center justify-end gap-2">
          <div className="flex min-w-0 max-w-full flex-wrap items-center justify-end gap-2">
            <TicketAvailability e={e} compact />
            {e.primary_source !== "mice" && <RsvpSignal n={e.rsvp_count} />}
            {Object.keys(e.additional_links ?? {}).length > 0 && (
              <span
                title="Duplicate listings on other sites were merged into this one"
                className="rounded-sm bg-warn/15 px-1 font-mono text-[9px] uppercase text-warn"
              >
                Merged ×{Object.keys(e.additional_links).length + 1}
              </span>
            )}
            <Button
              variant="ghost"
              onClick={(ev) => { ev.stopPropagation(); if (mobile) onClick(); else setExpanded(true); }}
              className="h-auto px-1 py-0 font-mono text-[10px] font-medium text-muted-foreground hover:text-foreground"
            >
              Details
            </Button>
            <ExternalEventLink
              href={e.source_url}
              onClick={openLink}
              aria-label={`Open ${e.title} on ${SOURCE_LABEL[e.primary_source]}`}
              className="inline-flex items-center gap-1 font-mono text-[10px] font-medium text-primary hover:underline"
            >
              Event <ArrowUpRight className="size-3" />
            </ExternalEventLink>
            <ExternalEventLink
              href={e.source_url}
              onClick={openLink}
              aria-label={`Get tickets for ${e.title}`}
              className="inline-flex items-center gap-1 rounded-sm bg-primary/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-primary hover:bg-primary/25"
            >
              <Ticket className="size-3" />
              {e.primary_source === "mice" ? "Register" : "Tickets"}
            </ExternalEventLink>
            <Button
              variant="ghost"
              aria-expanded={expanded}
              aria-label={expanded ? "Hide details" : "Show details"}
              onClick={(ev) => { ev.stopPropagation(); setExpanded((v) => !v); }}
              className="h-auto gap-0.5 px-1 py-0 font-mono text-[10px] font-medium text-muted-foreground hover:text-foreground"
            >
              {expanded ? "Less" : "More"}
              <ChevronDown className={cn("size-3 transition-transform", expanded && "rotate-180")} />
            </Button>
          </div>
        </div>
        {expanded && (
          <div
            onClick={(ev) => { if ((ev.target as HTMLElement).closest("a,button")) ev.stopPropagation(); }}
            className="mt-2 space-y-1.5 rounded border border-border bg-secondary/40 p-2 text-[11px]"
          >
            {e.image_url && (
              <EventImage src={e.image_url} className="aspect-[16/7] w-full rounded" />
            )}
            <div><span className="font-mono text-[9px] uppercase text-muted-foreground">When </span>
              {d.fullDay} {d.date} · <FeedTime e={e} /> (SGT)</div>
            <div><span className="font-mono text-[9px] uppercase text-muted-foreground">Venue </span>
              {[e.venue_name, e.address].filter(Boolean).join(", ") || "Not listed"}
              {(e.venue_name || e.address) && (
                <a className="ml-1 text-primary hover:underline" target="_blank" rel="noreferrer"
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([e.venue_name, e.address, "Singapore"].filter(Boolean).join(", "))}`}>Map</a>
              )}</div>
            {e.host_name && (
              <div><span className="font-mono text-[9px] uppercase text-muted-foreground">Host </span>
                {e.host_name}
                {e.host_followers ? ` · ${e.host_followers.toLocaleString()} followers` : ""}
                {e.host_event_count ? ` · ${e.host_event_count} events` : ""}</div>
            )}
            {e.why_go?.length > 0 && (
              <div>
                <span className="font-mono text-[9px] uppercase text-muted-foreground">Why go</span>
                <ul className="ml-4 list-disc">{e.why_go.map((w) => <li key={w}>{w}</li>)}</ul>
              </div>
            )}
            <p className="whitespace-pre-line text-muted-foreground">
              {e.description || e.summary || "No description provided."}
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <ExternalEventLink href={e.source_url}
                className="inline-flex items-center gap-1 rounded-sm bg-primary px-2 py-1 font-mono text-[10px] font-semibold text-primary-foreground">
                <Ticket className="size-3" /> {e.primary_source === "mice" ? "Register" : "Get tickets"}{e.ticket_price ? ` · ${e.ticket_price}` : ""}
              </ExternalEventLink>
              <TicketAvailability e={e} />
            </div>
          </div>
        )}
      </div>
    </motion.article>
  );
}

function FeedTime({ e }: { e: EventRow }) {
  return <>{e.date_only ? <span>Time unannounced</span> : <TimeRange start={e.start_time} end={e.end_time} />}{e.is_mice && <> · <MiceEndDate event={e} /></>}</>;
}
function EventThumbnail({ e }: { e: EventRow }) {
  return (
    <div className="relative aspect-video w-full shrink-0 self-start overflow-hidden rounded-md border border-border bg-secondary bg-gridlines">
      <EventImage
        src={e.image_url}
        alt={e.title}
        className="relative h-full w-full"
        poster={{
          title: e.title,
          category: e.category,
          start_time: e.start_time,
          venue_name: e.venue_name,
          address: e.address,
          is_mice: e.is_mice,
          compact: true,
        }}
      />
    </div>
  );
}

function Inspector({
  e,
  mobile,
  pool,
  onSelect,
}: {
  e: EventRow;
  mobile?: boolean;
  pool: readonly EventRow[];
  onSelect: (id: string) => void;
}) {
  const d = fmtDate(e.start_time);
  const now = useNow();
  const end = e.end_time ? fmtDate(e.end_time).time : null;
  const mapQ = encodeURIComponent([e.venue_name, e.address, e.city].filter(Boolean).join(", "));
  const district = eventVenueCluster(e);
  return (
    <motion.div
      initial={mobile ? false : { opacity: 0, x: 8 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
      className={cn(mobile ? "px-4 pb-28 pt-5" : "p-5")}
    >
      <EventImage
        src={e.image_url}
        alt={e.title}
        loading="eager"
        className="mb-4 aspect-[16/7] w-full rounded border border-border"
        poster={{
          title: e.title,
          category: e.category,
          start_time: e.start_time,
          venue_name: e.venue_name,
          address: e.address,
          is_mice: e.is_mice,
        }}
      />
      {e.is_approval_required && (
        <div className="mb-3 flex flex-wrap gap-1.5">
          <ApprovalPill />
        </div>
      )}
      <div className="flex items-start gap-3">
        <h2 className={cn("min-w-0 flex-1 font-semibold leading-tight", mobile ? "text-2xl" : "text-xl")}>
          {e.title}
        </h2>
        <LumaStatusDot event={e} className="mt-1" />
      </div>
      <Provenance event={e} />
      <p className="mt-2 flex flex-wrap items-center gap-1 font-mono text-[11px] text-muted-foreground">
        {d.fullDay} {d.date} · <FeedTime e={e} />
        {e.ticket_price ? <> · {e.ticket_price}</> : null}
      </p>
      <div className="mt-3">
        <TicketAvailability e={e} />
        {e.is_mice && (
          <div className="mt-2">
            <Countdown start={e.start_time} now={now} className="text-[11px]" />
          </div>
        )}
      </div>
      <ExternalEventLink
        href={e.source_url}
        className={cn(
          "mt-5 flex items-center justify-center gap-1.5 rounded bg-primary font-semibold text-primary-foreground transition-opacity hover:opacity-90",
          mobile ? "h-12 text-sm" : "h-10 text-[13px]",
        )}
      >
        {e.primary_source === "mice" ? "Register on event website" : `RSVP on ${SOURCE_LABEL[e.primary_source]}`} <ArrowUpRight className="size-4" />
      </ExternalEventLink>
      {e.primary_source !== "mice" && (
        <ExternalEventLink
          href={e.source_url}
          className={cn(
            "mt-2 flex items-center justify-center gap-1.5 rounded border border-primary/40 font-semibold text-primary transition-colors hover:bg-primary/10",
            mobile ? "h-11 text-sm" : "h-9 text-[13px]",
          )}
        >
          <Ticket className="size-4" />
          Get tickets{e.ticket_price ? ` · ${e.ticket_price}` : ""}
        </ExternalEventLink>
      )}
      <Section title="Why go">
        <ul className="space-y-2">
          {e.why_go.map((reason, i) => (
            <li key={i} className="flex gap-2.5 text-[13px] leading-relaxed">
              <span className="font-mono text-primary">{String(i + 1).padStart(2, "0")}</span>
              {reason}
            </li>
          ))}
        </ul>
      </Section>
      {e.summary && (
        <Section title="Summary">
          <p className="text-[13px] leading-relaxed text-muted-foreground">{e.summary}</p>
        </Section>
      )}
      {e.description && (
        <Section title="Description">
          <p className="whitespace-pre-line text-[13px] leading-relaxed text-muted-foreground">{e.description}</p>
        </Section>
      )}
      <Section title="Host">
        <div className="grid grid-cols-3 gap-px overflow-hidden rounded border border-border bg-border font-mono">
          <div className="col-span-3 bg-card px-2 py-2">
            <div className="text-[9px] uppercase text-muted-foreground">Host</div>
            <div className="text-[12px]">{e.host_name ?? "—"}</div>
          </div>
          <Metric label="Followers" value={e.host_followers?.toLocaleString() ?? "—"} />
          <Metric label="Events" value={e.host_event_count?.toString() ?? "—"} />
          <Metric label="Reported RSVPs" value={reportedRsvps(e)?.toLocaleString() ?? "Not published"} />
        </div>
        <EventContext event={e} />
      </Section>
      <OrganiserHistory event={e} />
      <Section title="Venue">
        <div className="flex items-start gap-2 text-[13px]">
          <MapPin className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          <div>
            <div>{e.venue_name ?? "TBA"}</div>
            <div className="text-muted-foreground">
              {[e.address, e.city].filter(Boolean).join(", ")}
            </div>
            {(district || nearestMrt(e)) && (
              <div className="mt-1.5 flex flex-wrap items-center gap-2 font-mono text-[11px] text-muted-foreground">
                {district && (
                  <span className="inline-flex items-center gap-1.5">
                    <ClusterMark id={district} className="size-3.5 text-primary" />
                    {VENUE_CLUSTERS.find((cluster) => cluster.id === district)?.label}
                  </span>
                )}
                <MrtBadge e={e} />
              </div>
            )}
          </div>
        </div>
        <a
          href={`https://www.google.com/maps/search/?api=1&query=${mapQ}`}
          target="_blank"
          rel="noreferrer"
          className="mt-2 inline-flex items-center gap-1 font-mono text-[11px] text-muted-foreground hover:text-foreground"
        >
          Open in maps <ArrowUpRight className="size-3" />
        </a>
      </Section>
      <Section title="Listed on">
        <SourceStamp e={e} />
      </Section>
      {e.tags?.length ? (
        <Section title="Tags">
          <div className="flex flex-wrap gap-1.5">
            {e.tags.map((tag) => (
              <TagPill key={tag} tag={tag} />
            ))}
          </div>
        </Section>
      ) : null}
      <RelatedEventsStrip event={e} pool={pool} onSelect={onSelect} />
    </motion.div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-6 border-t border-border pt-4">
      <h3 className="mb-3 font-mono text-[10px] uppercase text-muted-foreground">{title}</h3>
      {children}
    </section>
  );
}
function Metric({ label, value, wide }: { label: string; value: string; wide?: boolean }) {
  return (
    <div className={cn("bg-card px-2 py-2", wide && "col-span-2")}>
      <div className="text-[9px] uppercase text-muted-foreground">{label}</div>
      <div className="truncate text-[12px]">{value}</div>
    </div>
  );
}

function SyncDrawer({ selected, standalone }: { selected: Set<string>; standalone?: boolean }) {
  const [copied, setCopied] = useState(false);
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.host), []);
  const params = new URLSearchParams();
  const cats = [...selected].filter((s) => s.startsWith("cat:")).map((s) => s.slice(4));
  const srcs = [...selected].filter((s) => s.startsWith("src:")).map((s) => s.slice(4));
  if (cats.length) params.set("category", cats.join(","));
  if (srcs.length) params.set("source", srcs.join(","));
  const qs = params.toString() ? `?${params}` : "";
  const path = `${origin}/api/public/calendar/feed.ics${qs}`;
  return (
    <div className={cn("rounded border border-border bg-card p-4", !standalone && "mt-6")}>
      <div className="mb-2 flex items-center gap-2 text-[13px] font-medium">
        <CalendarPlus className="size-4 text-primary" />
        Live calendar
      </div>
      <p className="mb-4 text-[12px] leading-relaxed text-muted-foreground">
        Keep matching events updated in Apple Calendar, Google Calendar, or Outlook.
      </p>
      <div className="mb-3 overflow-hidden text-ellipsis whitespace-nowrap rounded bg-secondary px-2 py-2 font-mono text-[10px] text-muted-foreground">
        webcal://{path}
      </div>
      <div className="flex gap-2">
        <a
          href={`webcal://${path}`}
          className="flex h-10 flex-1 items-center justify-center rounded bg-primary text-xs font-semibold text-primary-foreground"
        >
          Subscribe
        </a>
        <Button variant="outline" size="icon"
          onClick={() => {
            navigator.clipboard.writeText(`https://${path}`);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
          className="grid size-10 place-items-center rounded border border-border text-muted-foreground"
          aria-label="Copy feed link"
        >
          {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
        </Button>
      </div>
    </div>
  );
}

function Shortcuts() {
  const keys = [
    ["j / k", "Next / previous"],
    ["/", "Search"],
    ["o", "Open RSVP"],
    ["g", "Grid / list"],
  ];
  return (
    <div className="mt-5 space-y-1.5 px-1 font-mono text-[10px] text-muted-foreground">
      <div className="mb-2 flex items-center gap-1 uppercase">
        <Keyboard className="size-3" /> Keys
      </div>
      {keys.map(([key, value]) => (
        <div key={key} className="flex justify-between">
          <kbd className="rounded border border-border px-1">{key}</kbd>
          <span>{value}</span>
        </div>
      ))}
    </div>
  );
}

/** Next scheduled scrape (UTC): all sources daily at 23:00 UTC (7am Singapore). */
function nextRefreshMs(now: number) {
  const best = nextScheduledImport("luma", now);
  return best === null ? null : best - now;
}

function fmtIn(ms: number) {
  const mins = Math.max(0, Math.round(ms / 60000));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

function agoStr(now: number, iso: string | null) {
  if (!iso) return "never";
  const m = Math.round((now - Date.parse(iso)) / 60000);
  return m < 1
    ? "just now"
    : m < 60
      ? `${m}m ago`
      : m < 1440
        ? `${Math.round(m / 60)}h ago`
        : `${Math.round(m / 1440)}d ago`;
}

function lastScrapeAt(rows: { started_at: string | null }[]) {
  return rows
    .map((r) => r.started_at)
    .filter(Boolean)
    .sort()
    .at(-1) ?? null;
}

/** One-line scrape freshness shown at the top of the page (mobile + desktop). */
function LastScraped() {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => { setHydrated(true); }, []);
  const fetchStatus = useServerFn(getScrapeStatus);
  const { data: rows = [] } = useQuery({
    queryKey: ["scrape-status"],
    queryFn: () => fetchStatus(),
    refetchInterval: 30_000,
  });
  const now = useNow(30_000);
  const last = lastScrapeAt(rows);
  const next = nextRefreshMs(now);
  return (
    <span className="min-w-0 truncate font-mono text-[11px] text-muted-foreground">
      {hydrated ? <>scraped {agoStr(now, last)}{next !== null ? ` · next ${fmtIn(next)}` : ""}</> : "Scrape status…"}
    </span>
  );
}

function Telemetry() {
  const hydrated = useHydrated();
  const fetchStatus = useServerFn(getScrapeStatus);
  const { data: rows = [] } = useQuery({
    queryKey: ["scrape-status"],
    queryFn: () => fetchStatus(),
    refetchInterval: 30_000,
  });
  const fetchMiceStatus = useServerFn(getMiceStatus);
  const { data: miceHealth = [] } = useQuery({
    queryKey: ["mice-status"],
    queryFn: () => fetchMiceStatus(),
    refetchInterval: 60_000,
  });
  const now = useNow(30_000);
  const miceRows = miceHealth.filter(r => !r.shared);
  const ago = (iso: string | null) => agoStr(now, iso);
  const total = rows.reduce((n, r) => n + r.events, 0);
  const last = lastScrapeAt(rows);
  return (
    <div className="flex flex-col font-mono text-[11px]">
      <div className="flex h-8 shrink-0 items-center gap-2 border-b border-border px-3 text-muted-foreground">
        <Activity className="size-3" /> Scrape status
        <span className="ml-auto">
          {hydrated ? `refreshed ${ago(last)}` : "Scrape status…"}
          {(() => {
            if (!hydrated) return "";
            const next = nextRefreshMs(now);
            return next !== null ? ` · next in ${fmtIn(next)}` : "";
          })()}
          {" · "}{total} upcoming
        </span>
      </div>
      <div className="grid grid-cols-1 content-start gap-px overflow-y-auto bg-border sm:grid-cols-2 xl:grid-cols-4">
        {rows.map((r) => (
          <div key={r.platform} className="bg-background p-3">
            <div className="flex items-center gap-1.5">
              <span className={cn("size-1.5 rounded-full", SRC_DOT[r.platform])} />
              <span>{SOURCE_LABEL[r.platform]}</span>
              <picture className="size-4 shrink-0"><source srcSet="/firecrawl-static.svg" media="(prefers-reduced-motion: reduce)" /><img src="/firecrawl-animated.svg" alt="Firecrawl" title="Firecrawl" className="size-4 object-contain" /></picture>
              <ScrapeStatusIcon status={r.status} found={r.found} className="ml-auto" />
              <span
                className={cn(
                  "rounded-sm px-1 text-[9px] uppercase",
                  r.status === "ok"
                    ? "bg-primary/15 text-primary"
                    : r.status === "error"
                      ? "bg-destructive/15 text-destructive"
                      : r.status === "running"
                        ? "bg-warn/15 text-warn"
                        : "text-muted-foreground",
                )}
              >
                {r.status}
              </span>
            </div>
            <div className="mt-2 space-y-0.5 text-muted-foreground">
              <ImportCountdown source={r.platform} />
              <div>
                last run {ago(r.started_at)}
                {r.started_at
                  ? ` · ${new Date(r.started_at).toLocaleString("en-SG", { timeZone: "Asia/Singapore", dateStyle: "medium", timeStyle: "short" })}`
                  : ""}
              </div>
              <div className="text-foreground">
                {r.events} upcoming listed · {r.found} found / {r.kept} kept / {r.merged} merged
              </div>
              {r.status === "error" && <div>last success {ago(r.last_success)}</div>}
              {r.error && <div className="break-words text-destructive">{r.status === "error" ? "Why: " : ""}{r.error}</div>}
              {r.status === "ok" && r.found === 0 && (
                <div className="text-warn">No listings returned last run</div>
              )}
            </div>
          </div>
        ))}
        {(() => {
          const failures = miceRows.filter((r) => r.status === "error" || r.status === "timed out" || r.error);
          const succeeded = miceRows.filter((r) => r.status === "ok").length;
          const status = miceRows.some((r) => r.status === "running" || r.status === "queued")
            ? "running"
            : failures.length > 0
              ? succeeded > 0
                ? "partial"
                : "error"
              : miceRows.length
                ? "ok"
                : "idle";
          const kept = miceRows.reduce((n, r) => n + r.kept, 0);
          const reasons = [...new Set(failures.map((r) => r.error).filter((v): v is string => !!v))];
          const failedLabels = failures.map((r) => r.label).join(", ");
          const lastRun = miceRows.map((r) => r.finished_at).filter((v): v is string => !!v).sort().at(-1) ?? null;
          return (
            <div className="bg-background p-3">
              <div className="flex items-center gap-1.5">
                <MiceMark className="size-3.5 text-muted-foreground" />
                <span>MICE</span>
                <picture className="size-4 shrink-0"><source srcSet="/firecrawl-static.svg" media="(prefers-reduced-motion: reduce)" /><img src="/firecrawl-animated.svg" alt="Firecrawl" title="Firecrawl" className="size-4 object-contain" /></picture>
                <ScrapeStatusIcon status={status} found={kept} className="ml-auto" />
                <span
                  className={cn(
                    "rounded-sm px-1 text-[9px] uppercase",
                    status === "ok"
                      ? "bg-primary/15 text-primary"
                      : status === "error"
                        ? "bg-destructive/15 text-destructive"
                        : status === "partial" || status === "running"
                          ? "bg-warn/15 text-warn"
                          : "text-muted-foreground",
                  )}
                >
                  {status}
                </span>
              </div>
              <div className="mt-2 space-y-0.5 text-muted-foreground">
                <ImportCountdown source="mice" />
                <div>
                  last run {ago(lastRun)}
                  {lastRun
                    ? ` · ${new Date(lastRun).toLocaleString("en-SG", { timeZone: "Asia/Singapore", dateStyle: "medium", timeStyle: "short" })}`
                    : ""}
                </div>
                <div className="text-foreground">
                  {kept} kept across latest venue imports · Changes processed Saturdays from 07:00 SGT
                </div>
                {failures.length > 0 && (
                  <div className={cn("break-words", status === "partial" ? "text-warn" : "text-destructive")}>
                    {failures.length} of {miceRows.length} {failures.length === 1 ? "source" : "sources"} skipped
                    {failedLabels ? ` (${failedLabels})` : ""}
                    {reasons.length > 0 ? ` · Why: ${reasons.join(" ")}` : ""}
                  </div>
                )}
              </div>
            </div>
          );
        })()}
      </div>
      <AiUsagePanel />
    </div>
  );
}

function fmtTok(n: number) {
  return n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${(n / 1e3).toFixed(1)}k` : String(n);
}

const AI_USAGE_OPEN_KEY = "highsignal-ai-usage-open";

/** OpenAI calls used by the event sorter, last 14 days — one line, chart behind a toggle. */
function AiUsagePanel() {
  const fetchUsage = useServerFn(getAiUsage);
  const { data } = useQuery({ queryKey: ["ai-usage"], queryFn: () => fetchUsage(), refetchInterval: 60_000 });
  const [open, setOpen] = useState(false);
  useEffect(() => {
    try {
      setOpen(localStorage.getItem(AI_USAGE_OPEN_KEY) === "1");
    } catch {
      /* storage unavailable — stay collapsed */
    }
  }, []);
  const toggle = () => {
    const next = !open;
    setOpen(next);
    try {
      localStorage.setItem(AI_USAGE_OPEN_KEY, next ? "1" : "0");
    } catch {
      /* storage unavailable */
    }
  };
  const days = data?.days ?? [];
  const max = Math.max(1, ...days.map((d) => d.calls));
  const t = data?.totals ?? { calls: 0, input: 0, output: 0, cost: 0 };
  return (
    <div className="shrink-0 border-t border-border font-mono text-[10px]">
      <button
        onClick={toggle}
        aria-expanded={open}
        className="flex w-full items-center gap-2 px-3 py-1.5 text-muted-foreground transition-colors hover:text-foreground"
      >
        <span className="shrink-0 text-foreground">AI 14d</span>
        <span className="shrink-0">{t.calls} calls</span>
        <span className="hidden shrink-0 sm:inline">
          {fmtTok(t.input)} in / {fmtTok(t.output)} out
        </span>
        <span className="shrink-0 text-foreground">≈ ${t.cost.toFixed(t.cost < 1 ? 3 : 2)}</span>
        <span className="ml-auto min-w-0 truncate">{data?.provider ?? "no AI calls yet"}</span>
        <ChevronDown className={cn("size-3 shrink-0 transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <>
          <div className="flex h-10 items-end gap-1 px-3 pb-1">
            {days.map((d) => (
              <div
                key={d.day}
                className="flex h-full flex-1 flex-col items-center justify-end gap-0.5"
                title={`${d.day}: ${d.calls} calls, ${fmtTok(d.input + d.output)} tokens`}
              >
                <div
                  className="w-full rounded-sm bg-primary/70"
                  style={{ height: `${(d.calls / max) * 100}%`, minHeight: d.calls ? 2 : 0 }}
                />
                <span className="text-[8px] text-muted-foreground">{d.day.slice(8)}</span>
              </div>
            ))}
          </div>
          <div className="px-3 pb-1.5 text-[9px] text-muted-foreground">
            Cost estimated at gpt-5-mini list price; tracking started today.
          </div>
        </>
      )}
    </div>
  );
}

type WhenFilter = { from: string; to: string; timeFrom: string; timeTo: string; preset: string };
const EMPTY_WHEN: WhenFilter = { from: "", to: "", timeFrom: "", timeTo: "", preset: "" };
function hasWhenFilter(value: WhenFilter) {
  return Boolean(value.from || value.to || value.timeFrom || value.timeTo);
}
const SG_TZ = "Asia/Singapore";
function sgParts(iso: string) {
  const p = new Intl.DateTimeFormat("en-CA", {
    timeZone: SG_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(iso));
  const g = (t: string) => p.find((x) => x.type === t)?.value ?? "";
  return { date: `${g("year")}-${g("month")}-${g("day")}`, time: `${g("hour")}:${g("minute")}` };
}
function sgToday(offset = 0) {
  return sgParts(new Date(Date.now() + offset * 86400_000).toISOString()).date;
}
function matchesWhen(e: EventRow, w: WhenFilter) {
  return feedMatchesWhen(e, w);
}
const DATE_PRESETS = [
  { id: "today", label: "Today", range: () => [sgToday(), sgToday()] },
  { id: "tomorrow", label: "Tomorrow", range: () => [sgToday(1), sgToday(1)] },
  { id: "weekend", label: "This weekend", range: () => weekendRange(0) },
  { id: "thisweek", label: "This week", range: () => [sgToday(), sgToday(6 - sgWeekdayMon())] },
  { id: "nextweek", label: "Next week", range: () => [sgToday(7 - sgWeekdayMon()), sgToday(13 - sgWeekdayMon())] },
  { id: "nextweekend", label: "Next weekend", range: () => weekendRange(7) },
  { id: "week", label: "7 days", range: () => [sgToday(), sgToday(6)] },
  { id: "14d", label: "14 days", range: () => [sgToday(), sgToday(13)] },
  { id: "21d", label: "3 weeks", range: () => [sgToday(), sgToday(20)] },
] as const;
/** Monday = 0 … Sunday = 6, in Singapore time. */
function sgWeekdayMon() {
  return (new Date(`${sgToday()}T12:00:00Z`).getUTCDay() + 6) % 7;
}
function weekendRange(extra: number): [string, string] {
  const [start, end] = weekendOffsets(sgWeekdayMon(), extra);
  return [sgToday(start), sgToday(end)];
}
const TIME_PRESETS = [
  { id: "early", label: "Breakfast", range: ["06:00", "09:29"] },
  { id: "morning", label: "Morning", range: ["06:00", "11:59"] },
  { id: "lunch", label: "Lunch", range: ["11:30", "13:59"] },
  { id: "afternoon", label: "Afternoon", range: ["12:00", "17:59"] },
  { id: "afterwork", label: "After work", range: ["17:30", "20:59"] },
  { id: "evening", label: "Evening", range: ["18:00", "23:59"] },
] as const;
function WhenFilterPanel({
  value,
  onChange,
}: {
  value: WhenFilter;
  onChange: (v: WhenFilter) => void;
}) {
  const chip = (on: boolean) =>
    cn(
      "rounded-full border px-2 py-0.5 font-mono text-[10px] uppercase tracking-wide transition-colors",
      on
        ? "border-primary bg-primary text-primary-foreground"
        : "border-border/70 bg-card/60 text-muted-foreground hover:border-foreground/25 hover:text-foreground",
    );
  const input =
    "h-8 w-full min-w-0 rounded border border-input bg-secondary/60 px-2 font-mono text-[11px] outline-none focus:border-ring";
  const set = (patch: Partial<WhenFilter>) => onChange({ ...value, ...patch });
  const timeOn = (r: readonly string[]) => value.timeFrom === r[0] && value.timeTo === r[1];
  const active = value.from || value.to || value.timeFrom || value.timeTo;
  return (
    <div className="mb-4 space-y-3 rounded-lg border border-border/70 bg-card/50 p-3 shadow-sm">
      <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
        <span className="flex items-center gap-1.5"><CalendarDays className="size-3.5 text-primary" />When · SGT</span>
        {active && (
          <button onClick={() => onChange(EMPTY_WHEN)} className="hover:text-foreground">
            Clear
          </button>
        )}
      </div>
      <div className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted-foreground/80">Date</div>
      <div className="flex flex-wrap gap-1.5">
        {DATE_PRESETS.map((p) => (
          <button
            key={p.id}
            className={chip(value.preset === p.id)}
            onClick={() => {
              const [from = "", to = ""] = p.range();
              set(
                value.preset === p.id
                  ? { from: "", to: "", preset: "" }
                  : { from, to, preset: p.id },
              );
            }}
          >
            {p.label}
          </button>
        ))}
      </div>
      <DaysAheadSlider value={value} onChange={onChange} />
      <div className="grid grid-cols-2 gap-2">
        <label className="space-y-1">
          <span className="font-mono text-[10px] text-muted-foreground">From date</span>
          <input
            type="date"
            aria-label="From date"
            value={value.from}
            onChange={(e) => set({ from: e.target.value, preset: "" })}
            className={input}
          />
        </label>
        <label className="space-y-1">
          <span className="font-mono text-[10px] text-muted-foreground">To date</span>
          <input
            type="date"
            aria-label="To date"
            value={value.to}
            onChange={(e) => set({ to: e.target.value, preset: "" })}
            className={input}
          />
        </label>
      </div>
      <div className="border-t border-border/60 pt-3 font-mono text-[9px] uppercase tracking-[0.14em] text-muted-foreground/80">Start time</div>
      <div className="flex flex-wrap gap-1.5">
        {TIME_PRESETS.map((p) => (
          <button
            key={p.id}
            className={chip(timeOn(p.range))}
            onClick={() =>
              set(
                timeOn(p.range)
                  ? { timeFrom: "", timeTo: "" }
                  : { timeFrom: p.range[0], timeTo: p.range[1] },
              )
            }
          >
            {p.label}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <label className="space-y-1">
          <span className="font-mono text-[10px] text-muted-foreground">Starts after</span>
          <input
            type="time"
            aria-label="Starts after"
            value={value.timeFrom}
            onChange={(e) => set({ timeFrom: e.target.value })}
            className={input}
          />
        </label>
        <label className="space-y-1">
          <span className="font-mono text-[10px] text-muted-foreground">Starts before</span>
          <input
            type="time"
            aria-label="Starts before"
            value={value.timeTo}
            onChange={(e) => set({ timeTo: e.target.value })}
            className={input}
          />
        </label>
      </div>
    </div>
  );
}


/** Slider plus a typed box picking how many days ahead (from today, Singapore time) the feed covers. */
function DaysAheadSlider({ value, onChange }: { value: WhenFilter; onChange: (v: WhenFilter) => void }) {
  const today = sgToday();
  const offset = daysAheadOffset(value.from, value.to, today);
  const count = daysAheadCount(offset);
  const [draft, setDraft] = useState(count === null ? "" : String(count));
  useEffect(() => {
    setDraft(count === null ? "" : String(count));
  }, [count]);
  const apply = (n: number) => onChange({ ...value, from: sgToday(), to: sgToday(n), preset: daysAheadPreset(n) });
  const clearWindow = () => onChange({ ...value, from: "", to: "", preset: "" });
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2 font-mono text-[10px] text-muted-foreground">
        <span>Days ahead</span>
        <span className="flex items-center gap-1">
          <input
            type="number"
            inputMode="numeric"
            min={1}
            max={MAX_DAYS_AHEAD}
            value={draft}
            placeholder="Any"
            aria-label="Days ahead to view"
            title={daysAheadLabel(offset)}
            onChange={(e) => {
              setDraft(e.target.value);
              const n = typedDaysToOffset(e.target.value);
              if (n !== null) apply(n);
            }}
            onBlur={() => {
              const n = typedDaysToOffset(draft);
              if (n === null) clearWindow();
              else apply(n);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") (e.target as HTMLInputElement).blur();
            }}
            className="h-6 w-14 rounded border border-input bg-secondary/60 px-1.5 text-right font-mono text-[11px] text-foreground outline-none focus:border-ring [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
          />
          <span className="text-muted-foreground/70">days</span>
        </span>
      </div>
      <input
        type="range"
        min={0}
        max={MAX_DAYS_AHEAD - 1}
        step={1}
        value={offset ?? MAX_DAYS_AHEAD - 1}
        aria-label="Days ahead"
        onChange={(e) => apply(Number(e.target.value))}
        className="h-1.5 w-full cursor-pointer accent-primary"
      />
      <div className="flex justify-between font-mono text-[9px] text-muted-foreground/70">
        <span>1</span>
        <span>{MAX_DAYS_AHEAD}</span>
      </div>
    </div>
  );
}

function SkyTone() {
  const phase = skyPhase(useNow(60_000));
  return <div aria-hidden className="sky-tone pointer-events-none absolute inset-x-0 top-0 -z-10 h-28" data-phase={phase} />;
}

function LiveBeacon({ e, now }: { e: EventRow; now: number }) {
  const state = liveState(e as EventRow & { date_only?: boolean }, now);
  if (!state) return null;
  return (
    <span title={state === "live" ? "Happening now" : "Starts within 3 hours"} className={cn("inline-flex items-center gap-1 rounded-sm px-1.5 py-px font-mono text-[9px] font-semibold uppercase tracking-wider", state === "live" ? "bg-go/15 text-go" : "bg-warn/15 text-warn")}>
      <span className="relative flex size-1.5"><span className="absolute inline-flex size-full animate-ping rounded-full bg-current opacity-60" /><span className="relative inline-flex size-1.5 rounded-full bg-current" /></span>
      {state === "live" ? "Live now" : "Live today"}
    </span>
  );
}

function DateRibbon({ iso, mobile, count, today }: { iso: string; mobile: boolean; count: number; today: boolean }) {
  const label = new Date(iso).toLocaleDateString("en-SG", { timeZone: "Asia/Singapore", weekday: "short", day: "2-digit", month: "short" }).replace(",", "").toUpperCase().split(" ");
  return (
    <div role="separator" className={cn("col-span-full flex items-center gap-2 font-mono text-[10px] font-semibold tracking-[0.18em] text-muted-foreground", mobile ? "bg-background px-3 pb-1 pt-3" : "pt-2 first:pt-0")}>
      <span className="rounded-sm border border-border bg-card px-1.5 py-0.5 text-foreground">{label[0]} · {label.slice(1).join(" ")}</span>
      <span
        title={today ? "Events happening today, including ones already running (Singapore time)" : "Events happening on this day, including ones already running (Singapore time)"}
        className={cn("inline-flex items-center gap-1 rounded-full border bg-day-count-surface px-1.5 py-0.5 shadow-[0_0_10px_-3px_var(--day-count)]", today ? "border-day-count/60" : "border-day-count/30")}
      >
        <CalendarDays size={9} strokeWidth={2.6} className="text-day-count" />
        <span className="text-[11px] font-extrabold leading-none tracking-normal text-day-count">{count}</span>
        <span className="text-[9px] font-semibold text-day-count/60">{today ? "today" : count === 1 ? "event" : "events"}</span>
      </span>
      <span className="h-px flex-1 bg-gradient-to-r from-border to-transparent" />
    </div>
  );
}
