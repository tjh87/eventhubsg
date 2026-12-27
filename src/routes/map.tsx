import {useFeatures} from "@/lib/features.functions";
import { DistrictCard } from "@/components/DistrictCard";
import { districtSummary } from "@/lib/district";
import { useNow } from "@/components/Countdown";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ClientOnly } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { lazy, Suspense, useMemo, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { eventsQuery, SOURCE_LABEL } from "@/lib/events";
import { miceQuery } from "@/lib/mice-query";
import { combineWorkspaceEvents, type FeedEvent } from "@/lib/workspace-events";
import { eventVenue, eventVenueCluster, eventVenueKey, VENUE_CLUSTERS, type VenueCluster } from "@/lib/analytics";
import { venuePosition } from "@/lib/venue-geo";
import { ClusterMark } from "@/components/Marks";
import { cn } from "@/lib/utils";
import type { MapVenue } from "@/components/VenueMap";
import logo from "@/assets/event-hub-sg-mark-transparent.png";

const VenueMap = lazy(() => import("@/components/VenueMap"));

export const Route = createFileRoute("/map")({
  head: () => ({
    meta: [
      { title: "Venue Map — Event Hub SG" },
      { name: "description", content: "See where Singapore's upcoming AI, tech, finance and expo events happen, grouped by district." },
      { property: "og:title", content: "Venue Map — Event Hub SG" },
      { property: "og:description", content: "Upcoming Singapore events pinned by venue and grouped by district." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: MapPage,
});

const CATS = ["AI", "Tech", "Finance"] as const;
const SOURCES = ["luma", "eventbrite", "meetup", "mice"] as const;
const CAT_COLOR: Record<string, string> = { AI: "var(--cat-ai)", Tech: "var(--cat-tech)", Finance: "var(--cat-finance)" };

function when(e: FeedEvent) {
  const d = new Date(e.start_time);
  const opts: Intl.DateTimeFormatOptions = e.date_only ? { timeZone: "Asia/Singapore", weekday: "short", day: "2-digit", month: "short" } : { timeZone: "Asia/Singapore", weekday: "short", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" };
  return d.toLocaleString("en-SG", opts);
}

function MapPage() {
  const cards=useFeatures().data?.districts??true;
  const { data: events = [] } = useQuery({ ...eventsQuery, refetchInterval: 180_000 });
  const { data: mice = [] } = useQuery({ ...miceQuery, refetchInterval: 180_000 });
  const [cats, setCats] = useState<Set<string>>(new Set(CATS));
  const [sources, setSources] = useState<Set<string>>(new Set(SOURCES));
  const [district, setDistrict] = useState<VenueCluster | null>(null);
  const [range, setRange] = useState<"all" | "7d" | "30d">("all");

  const now = useNow(30000);
  const physical = useMemo(() => {
    return combineWorkspaceEvents(events, mice, now).flatMap((e) => {
      const key = eventVenueKey(e); const label = eventVenue(e);
      if (!key || !label) return [];
      return [{ e, key, label, cluster: eventVenueCluster(e) ?? ("other" as VenueCluster) }];
    });
  }, [events, mice, now]);

  const filtered = useMemo(() => {
    const limit = range === "all" ? Infinity : now + (range === "7d" ? 7 : 30) * 86400_000;
    return physical.filter(({ e }) => (cats.size === 0 || cats.has(e.category)) && sources.has(e.primary_source) && Date.parse(e.start_time) < limit);
  }, [physical, cats, sources, range, now]);

  const summary = district ? districtSummary(district,filtered) : null;
  const districts = useMemo(()=>VENUE_CLUSTERS.map((c) => ({ id: c.id, label: c.label, count: filtered.filter((r) => r.cluster === c.id).length })),[filtered]);

  const count = summary?.count ?? filtered.length;
  const venues = useMemo<MapVenue[]>(() => {
    const byKey = new Map<string, MapVenue & { cats: Record<string, number> }>();
    for (const { e, key, label, cluster } of filtered) {
      if (district && cluster !== district) continue;
      let v = byKey.get(key);
      if (!v) {
        const { pos, approximate } = venuePosition(key, `${e.venue_name ?? ""} ${e.address ?? ""}`, cluster);
        v = { key, label, cluster, pos, approximate, count: 0, color: "", events: [], cats: {} };
        byKey.set(key, v);
      }
      v.count++; v.cats[e.category] = (v.cats[e.category] ?? 0) + 1;
      v.events.push({ id: e.id, title: e.title, when: when(e), href: e.primary_source==="mice" ? e.source_url : `/events/${e.id}`, external: e.primary_source==="mice" });
    }
    return [...byKey.values()].map((v) => {
      const top = Object.entries(v.cats).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "";
      return { ...v, color: CAT_COLOR[top] ?? "var(--muted-foreground)" };
    });
  }, [filtered, district]);

  const toggle = (set: Set<string>, value: string, update: (s: Set<string>) => void) => { const next = new Set(set); if (next.has(value)) next.delete(value); else next.add(value); update(next); };
  const pill = (on: boolean) => cn("inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[11px] transition-colors", on ? "border-primary/50 bg-primary/10 text-foreground" : "border-border bg-card text-muted-foreground hover:text-foreground");

  return (
    <div className="touch-workspace flex h-dvh flex-col bg-background text-foreground">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-border px-3 py-2 sm:px-4">
        <Link to="/" aria-label="Event Hub SG — main events" className="flex items-center gap-2 rounded">
          <ArrowLeft className="size-4 text-muted-foreground" />
          <img src={logo} alt="Event Hub SG" className="h-8 w-10 object-contain" />
          <div>
            <div className="text-sm font-semibold">Venue map</div>
            <div className="font-mono text-[10px] uppercase text-muted-foreground">{count} event{count===1?"":"s"} · {venues.length} venue{venues.length===1?"":"s"} shown</div>
          </div>
        </Link>
        <div className="-mx-3 flex w-[calc(100%+1.5rem)] items-center gap-1.5 overflow-x-auto px-3 pb-0.5 [scrollbar-width:none] sm:mx-0 sm:w-auto sm:flex-wrap sm:overflow-visible sm:px-0 [&>*]:shrink-0">
          {CATS.map((c) => <button key={c} type="button" className={pill(cats.has(c))} aria-pressed={cats.has(c)} onClick={() => toggle(cats, c, setCats)}><span className="size-2 rounded-full" style={{ background: CAT_COLOR[c] }} />{c}</button>)}
          <span className="mx-1 h-4 w-px bg-border" />
          {SOURCES.map((s) => <button key={s} type="button" className={pill(sources.has(s))} aria-pressed={sources.has(s)} onClick={() => toggle(sources, s, setSources)}>{SOURCE_LABEL[s]}</button>)}
          <span className="mx-1 h-4 w-px bg-border" />
          {(["all", "7d", "30d"] as const).map((r) => <button key={r} type="button" className={pill(range === r)} aria-pressed={range === r} onClick={() => setRange(r)}>{r === "all" ? "All upcoming" : r === "7d" ? "Next 7 days" : "Next 30 days"}</button>)}
        </div>
      </header>
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <aside className="flex shrink-0 gap-1.5 overflow-x-auto border-b border-border p-2 lg:w-60 lg:flex-col lg:overflow-y-auto lg:border-b-0 lg:border-r">
          <button type="button" className={cn(pill(district === null), "shrink-0 whitespace-nowrap")} aria-pressed={district === null} onClick={() => setDistrict(null)}>All districts · {filtered.length}</button>
          {districts.map((d) => (
            <button key={d.id} type="button" className={cn(pill(district === d.id), "shrink-0 justify-between")} aria-pressed={district === d.id} onClick={() => setDistrict(district === d.id ? null : d.id)}>
              <span className="flex items-center gap-1 whitespace-nowrap"><ClusterMark id={d.id} className="size-3" />{d.label}</span><span>{d.count}</span>
            </button>
          ))}
          <p className="hidden px-1 pt-2 text-[10px] text-muted-foreground lg:block">Zoomed out, pins group by district — tap a bubble to explore venues. Pin colour shows the venue's main category. Online and unannounced venues aren't mapped.</p>
        </aside>
        <main className="relative min-h-0 flex-1">
          <ClientOnly fallback={<div className="h-full w-full animate-pulse bg-muted" />}>
            <Suspense fallback={<div className="h-full w-full animate-pulse bg-muted" />}>
              <VenueMap venues={venues} districts={districts} focus={district} onDistrict={setDistrict} />
            </Suspense>
          </ClientOnly>
          {cards && district && summary && <DistrictCard district={district} summary={summary} onClose={()=>setDistrict(null)}/>}
        </main>
      </div>
    </div>
  );
}
