import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { Panel, PanelGroup, PanelResizeHandle } from "react-resizable-panels";
import { motion, AnimatePresence } from "motion/react";
import {
  Search, Sun, Moon, CalendarPlus, Copy, Check, MapPin, Users, ArrowUpRight, LayoutList, LayoutGrid, Activity, Keyboard,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { eventsQuery, runsQuery, CATEGORY_LABEL, SOURCE_LABEL, type EventRow } from "@/lib/events";
import { BranchedMenu, type Branch } from "@/components/BranchedMenu";
import { ApprovalPill, CategoryPill, RsvpSignal, SourceStamp, SRC_DOT, fmtDate } from "@/components/EventBits";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "HighSignal — Tech, AI & Finance events from Luma, Eventbrite, Meetup" },
      { name: "description", content: "AI-curated tech, AI and finance events aggregated from Luma, Eventbrite and Meetup, deduplicated, with a live calendar feed." },
      { property: "og:title", content: "HighSignal — curated tech, AI & finance events" },
      { property: "og:description", content: "One deduplicated feed of high-signal events from Luma, Eventbrite and Meetup, synced to your calendar." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Workspace,
});

const CAT_DOT = { AI: "bg-cat-ai", Tech: "bg-cat-tech", Finance: "bg-cat-finance" } as const;

function Workspace() {
  const { data: events = [], isLoading } = useQuery(eventsQuery);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [query, setQuery] = useState("");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [view, setView] = useState<"list" | "grid">("list");
  const [dark, setDark] = useState(true);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);

  const branches: Branch[] = useMemo(() => {
    const count = (fn: (e: EventRow) => boolean) => events.filter(fn).length;
    const cities = [...new Set(events.map((e) => e.city))].sort();
    return [
      { id: "cat", label: "Domain", children: (["AI", "Tech", "Finance"] as const).map((c) => ({ id: `cat:${c}`, label: CATEGORY_LABEL[c], count: count((e) => e.category === c), dot: CAT_DOT[c] })) },
      { id: "city", label: "City", children: cities.map((c) => ({ id: `city:${c}`, label: c, count: count((e) => e.city === c) })) },
      { id: "src", label: "Source", children: (["luma", "eventbrite", "meetup"] as const).map((s) => ({ id: `src:${s}`, label: s === "luma" ? "Luma (member)" : SOURCE_LABEL[s], count: count((e) => e.primary_source === s || !!e.additional_links?.[s]), dot: SRC_DOT[s] })) },
    ];
  }, [events]);

  const filtered = useMemo(() => {
    const by = (p: string) => [...selected].filter((s) => s.startsWith(p + ":")).map((s) => s.slice(p.length + 1));
    const cats = by("cat"), cities = by("city"), srcs = by("src");
    const q = query.trim().toLowerCase();
    return events.filter((e) =>
      (!cats.length || cats.includes(e.category)) &&
      (!cities.length || cities.includes(e.city)) &&
      (!srcs.length || srcs.some((s) => e.primary_source === s || e.additional_links?.[s])) &&
      (!q || [e.title, e.summary, e.host_name, e.venue_name, ...(e.tags ?? [])].join(" ").toLowerCase().includes(q)),
    );
  }, [events, selected, query]);

  const active = filtered.find((e) => e.id === activeId) ?? filtered[0] ?? null;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === "INPUT") {
        if (e.key === "Escape") (e.target as HTMLInputElement).blur();
        return;
      }
      const idx = active ? filtered.findIndex((x) => x.id === active.id) : -1;
      if (e.key === "j" || e.key === "ArrowDown") { e.preventDefault(); const n = filtered[Math.min(idx + 1, filtered.length - 1)]; if (n) setActiveId(n.id); }
      if (e.key === "k" || e.key === "ArrowUp") { e.preventDefault(); const n = filtered[Math.max(idx - 1, 0)]; if (n) setActiveId(n.id); }
      if (e.key === "/") { e.preventDefault(); searchRef.current?.focus(); }
      if (e.key === "o" && active) window.open(active.source_url, "_blank");
      if (e.key === "t") setDark((d) => !d);
      if (e.key === "g") setView((v) => (v === "list" ? "grid" : "list"));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [filtered, active]);

  useEffect(() => {
    if (active) document.getElementById(`ev-${active.id}`)?.scrollIntoView({ block: "nearest" });
  }, [active?.id]);

  const toggle = (id: string) => setSelected((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });

  return (
    <div className="flex h-screen flex-col bg-background text-foreground">
      <header className="flex h-11 shrink-0 items-center gap-3 border-b border-border px-3">
        <div className="flex items-center gap-2 font-mono text-[13px] font-medium tracking-tight">
          <span className="grid size-5 place-items-center rounded-sm bg-primary text-[10px] font-bold text-primary-foreground">HS</span>
          HighSignal
          <span className="text-muted-foreground">/ events</span>
        </div>
        <div className="relative ml-4 max-w-md flex-1">
          <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            ref={searchRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search events, hosts, tags"
            className="h-7 w-full rounded border border-border bg-secondary/50 pl-8 pr-8 font-mono text-[12px] outline-none placeholder:text-muted-foreground focus:border-ring"
          />
          <kbd className="absolute right-2 top-1/2 -translate-y-1/2 rounded border border-border px-1 font-mono text-[10px] text-muted-foreground">/</kbd>
        </div>
        <div className="ml-auto flex items-center gap-1">
          <IconBtn label="Toggle view (g)" onClick={() => setView((v) => (v === "list" ? "grid" : "list"))}>
            {view === "list" ? <LayoutGrid className="size-3.5" /> : <LayoutList className="size-3.5" />}
          </IconBtn>
          <IconBtn label="Toggle theme (t)" onClick={() => setDark((d) => !d)}>
            {dark ? <Sun className="size-3.5" /> : <Moon className="size-3.5" />}
          </IconBtn>
        </div>
      </header>

      <PanelGroup direction="vertical" className="flex-1">
        <Panel defaultSize={82} minSize={40}>
          <PanelGroup direction="horizontal" autoSaveId="hs-main">
            <Panel defaultSize={18} minSize={12} maxSize={30} className="overflow-y-auto border-r border-border p-3">
              <BranchedMenu branches={branches} selected={selected} onToggle={toggle} onClear={() => setSelected(new Set())} total={events.length} />
              <SyncDrawer selected={selected} />
              <Shortcuts />
            </Panel>
            <Handle />
            <Panel defaultSize={50} minSize={30} className="bg-gridlines">
              <div className="flex h-8 items-center justify-between border-b border-border bg-background/80 px-3 font-mono text-[11px] text-muted-foreground backdrop-blur">
                <span>{filtered.length} events · sorted by start time</span>
                <span>j/k to move · o to RSVP</span>
              </div>
              <div className="h-[calc(100%-2rem)] overflow-y-auto p-3">
                {isLoading ? (
                  <div className="space-y-2">{Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-24 animate-pulse rounded border border-border bg-card" />)}</div>
                ) : filtered.length === 0 ? (
                  <div className="grid h-64 place-items-center font-mono text-[12px] text-muted-foreground">No events match these filters.</div>
                ) : (
                  <div className={cn(view === "grid" ? "grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-2" : "space-y-2")}>
                    {filtered.map((e) => (
                      <EventCard key={e.id} e={e} active={active?.id === e.id} onClick={() => setActiveId(e.id)} />
                    ))}
                  </div>
                )}
              </div>
            </Panel>
            <Handle />
            <Panel defaultSize={32} minSize={22} className="overflow-y-auto">
              <AnimatePresence mode="wait">
                {active ? <Inspector key={active.id} e={active} /> : null}
              </AnimatePresence>
            </Panel>
          </PanelGroup>
        </Panel>
        <PanelResizeHandle className="h-px bg-border transition-colors hover:bg-primary data-[resize-handle-state=drag]:bg-primary" />
        <Panel defaultSize={18} minSize={8} className="overflow-hidden">
          <Telemetry />
        </Panel>
      </PanelGroup>
    </div>
  );
}

function Handle() {
  return <PanelResizeHandle className="w-px bg-border transition-colors hover:bg-primary data-[resize-handle-state=drag]:bg-primary" />;
}

function IconBtn({ children, label, onClick }: { children: React.ReactNode; label: string; onClick: () => void }) {
  return (
    <button aria-label={label} title={label} onClick={onClick} className="grid size-7 place-items-center rounded text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground">
      {children}
    </button>
  );
}

function EventCard({ e, active, onClick }: { e: EventRow; active: boolean; onClick: () => void }) {
  const d = fmtDate(e.start_time);
  return (
    <motion.button
      id={`ev-${e.id}`}
      onClick={onClick}
      whileHover={{ y: -2 }}
      transition={{ type: "spring", stiffness: 350, damping: 28 }}
      className={cn(
        "group flex w-full gap-3 rounded border bg-card p-3 text-left transition-colors",
        active ? "border-primary/60 ring-1 ring-primary/30" : "border-border hover:border-foreground/20",
      )}
    >
      <div className="w-12 shrink-0 border-r border-border pr-3 font-mono">
        <div className="text-[10px] uppercase text-muted-foreground">{d.day}</div>
        <div className="text-[13px] font-medium leading-tight">{d.date}</div>
        <div className="mt-1 text-[10px] text-muted-foreground">{d.time}</div>
      </div>
      <div className="min-w-0 flex-1">
        <div className="mb-1 flex flex-wrap items-center gap-1.5">
          <CategoryPill c={e.category} />
          {e.is_approval_required && <ApprovalPill />}
        </div>
        <div className="truncate text-[14px] font-medium tracking-tight">{e.title}</div>
        <div className="mt-0.5 line-clamp-1 text-[12px] text-muted-foreground">{e.summary}</div>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <SourceStamp e={e} />
          <RsvpSignal n={e.rsvp_count} />
        </div>
      </div>
    </motion.button>
  );
}

function Inspector({ e }: { e: EventRow }) {
  const d = fmtDate(e.start_time);
  const end = e.end_time ? fmtDate(e.end_time).time : null;
  const mapQ = encodeURIComponent([e.venue_name, e.address, e.city].filter(Boolean).join(", "));
  return (
    <motion.div initial={{ opacity: 0, x: 8 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} className="p-4">
      <div className="mb-2 flex flex-wrap gap-1.5">
        <CategoryPill c={e.category} />
        {e.is_approval_required && <ApprovalPill />}
      </div>
      <h2 className="text-[19px] font-semibold leading-snug tracking-tight">{e.title}</h2>
      <p className="mt-1 font-mono text-[12px] text-muted-foreground">
        {d.day} {d.date} · {d.time}{end ? `–${end}` : ""} · {e.ticket_price ?? "—"}
      </p>
      <a href={e.source_url} target="_blank" rel="noreferrer" className="mt-4 flex h-9 items-center justify-center gap-1.5 rounded bg-primary text-[13px] font-medium text-primary-foreground transition-opacity hover:opacity-90">
        RSVP on {SOURCE_LABEL[e.primary_source]} <ArrowUpRight className="size-3.5" />
      </a>

      <Section title="Why go">
        <ul className="space-y-1.5">
          {e.why_go.map((w, i) => (
            <li key={i} className="flex gap-2 text-[13px]"><span className="font-mono text-primary">{String(i + 1).padStart(2, "0")}</span>{w}</li>
          ))}
        </ul>
      </Section>

      {e.summary && <Section title="Summary"><p className="text-[13px] leading-relaxed text-muted-foreground">{e.summary}</p></Section>}

      <Section title="Host">
        <div className="grid grid-cols-3 gap-px overflow-hidden rounded border border-border bg-border font-mono">
          <Metric label="Host" value={e.host_name ?? "—"} wide />
          <Metric label="Followers" value={e.host_followers?.toLocaleString() ?? "—"} />
          <Metric label="Events" value={e.host_event_count?.toString() ?? "—"} />
          <Metric label="Going" value={e.rsvp_count.toString()} />
        </div>
      </Section>

      <Section title="Venue">
        <div className="flex items-start gap-2 text-[13px]">
          <MapPin className="mt-0.5 size-3.5 text-muted-foreground" />
          <div>
            <div>{e.venue_name ?? "TBA"}</div>
            <div className="text-muted-foreground">{[e.address, e.city].filter(Boolean).join(", ")}</div>
          </div>
        </div>
        <a href={`https://www.google.com/maps/search/?api=1&query=${mapQ}`} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 font-mono text-[11px] text-muted-foreground hover:text-foreground">
          Open in maps <ArrowUpRight className="size-3" />
        </a>
      </Section>

      <Section title="Listed on"><SourceStamp e={e} /></Section>
      {e.tags?.length ? (
        <Section title="Tags">
          <div className="flex flex-wrap gap-1">{e.tags.map((t) => <span key={t} className="rounded-sm bg-secondary px-1.5 py-px font-mono text-[11px] text-muted-foreground">#{t}</span>)}</div>
        </Section>
      ) : null}
    </motion.div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-5 border-t border-border pt-3">
      <h3 className="mb-2 font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">{title}</h3>
      {children}
    </section>
  );
}

function Metric({ label, value, wide }: { label: string; value: string; wide?: boolean }) {
  return (
    <div className={cn("bg-card px-2 py-1.5", wide && "col-span-2")}>
      <div className="text-[9px] uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className="truncate text-[12px]">{value}</div>
    </div>
  );
}

function SyncDrawer({ selected }: { selected: Set<string> }) {
  const [copied, setCopied] = useState(false);
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.host), []);
  const params = new URLSearchParams();
  const cats = [...selected].filter((s) => s.startsWith("cat:"));
  const cities = [...selected].filter((s) => s.startsWith("city:"));
  const srcs = [...selected].filter((s) => s.startsWith("src:"));
  if (cats.length === 1) params.set("category", cats[0]!.slice(4));
  if (cities.length === 1) params.set("city", cities[0]!.slice(5));
  if (srcs.length === 1) params.set("source", srcs[0]!.slice(4));
  const qs = params.toString() ? `?${params}` : "";
  const path = `${origin}/api/public/calendar/feed.ics${qs}`;
  return (
    <div className="mt-6 rounded border border-border bg-card p-3">
      <div className="mb-1 flex items-center gap-1.5 text-[12px] font-medium"><CalendarPlus className="size-3.5 text-primary" /> Calendar sync</div>
      <p className="mb-2 text-[11px] text-muted-foreground">Live feed for Apple, Google or Outlook. Uses one domain, city and source filter if selected.</p>
      <div className="mb-2 truncate rounded bg-secondary px-2 py-1 font-mono text-[10px] text-muted-foreground">webcal://{path}</div>
      <div className="flex gap-1">
        <a href={`webcal://${path}`} className="flex-1 rounded bg-primary py-1 text-center text-[11px] font-medium text-primary-foreground">Subscribe</a>
        <button
          onClick={() => { navigator.clipboard.writeText(`https://${path}`); setCopied(true); setTimeout(() => setCopied(false), 1500); }}
          className="grid w-8 place-items-center rounded border border-border text-muted-foreground hover:text-foreground"
          aria-label="Copy feed link"
        >
          {copied ? <Check className="size-3" /> : <Copy className="size-3" />}
        </button>
      </div>
    </div>
  );
}

function Shortcuts() {
  const keys = [["j / k", "Next / previous"], ["/", "Search"], ["o", "Open RSVP"], ["g", "Grid / list"], ["t", "Theme"]];
  return (
    <div className="mt-4 space-y-1 px-1 font-mono text-[10px] text-muted-foreground">
      <div className="mb-1 flex items-center gap-1 uppercase tracking-[0.14em]"><Keyboard className="size-3" /> Keys</div>
      {keys.map(([k, v]) => (
        <div key={k} className="flex justify-between"><kbd className="rounded border border-border px-1">{k}</kbd><span>{v}</span></div>
      ))}
    </div>
  );
}

function Telemetry() {
  const { data: runs = [] } = useQuery({ ...runsQuery, refetchInterval: 30_000 });
  const latest = (["luma", "eventbrite", "meetup"] as const).map((p) => ({ p, r: runs.find((x) => x.platform === p) }));
  return (
    <div className="flex h-full flex-col font-mono text-[11px]">
      <div className="flex h-7 shrink-0 items-center gap-2 border-b border-border px-3 text-muted-foreground">
        <Activity className="size-3" /> Ingestion telemetry
      </div>
      <div className="grid flex-1 grid-cols-3 gap-px overflow-y-auto bg-border">
        {latest.map(({ p, r }) => (
          <div key={p} className="bg-background p-3">
            <div className="flex items-center gap-1.5">
              <span className={cn("size-1.5 rounded-full", SRC_DOT[p])} />
              <span className="text-foreground">{SOURCE_LABEL[p]}</span>
              <span className={cn("ml-auto rounded-sm px-1 text-[9px] uppercase", !r ? "text-muted-foreground" : r.status === "ok" ? "bg-primary/15 text-primary" : r.status === "error" ? "bg-destructive/15 text-destructive" : "bg-warn/15 text-warn")}>
                {r?.status ?? "idle"}
              </span>
            </div>
            {r ? (
              <div className="mt-2 space-y-0.5 text-muted-foreground">
                <div>last sync {new Date(r.started_at).toLocaleString()}</div>
                <div className="text-foreground">{r.found} found · {r.kept} kept · {r.merged} merged</div>
                {r.error && <div className="line-clamp-2 text-destructive">{r.error}</div>}
              </div>
            ) : (
              <div className="mt-2 text-muted-foreground">No runs yet. Showing sample events.</div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
