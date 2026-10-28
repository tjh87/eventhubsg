import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery, useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Building2, Search, RotateCcw, ArrowUpRight, MapPin, X, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EventImage } from "@/components/EventImage";
import { TimeRange, CategoryPill } from "@/components/EventBits";
import { useNow } from "@/components/Countdown";
import { miceQuery } from "@/lib/mice-query";
import { getMiceStatus } from "@/lib/mice-status.functions";
import { isMiceTitle, miceActive, miceWithinWeek, type MiceEvent } from "@/lib/mice";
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
function MiceWorkspace() {
  const { data, refetch, isFetching } = useSuspenseQuery({ ...miceQuery, refetchInterval: 180_000 });
  const now = useNow();
  const [query, setQuery] = useState(""); const [venue, setVenue] = useState<string | null>(null); const [selected, setSelected] = useState<string | null>(null);
  const [catFilter, setCatFilter] = useState<Set<string>>(() => new Set(["AI", "Tech", "Finance"]));
  const getStatus = useServerFn(getMiceStatus);
  const status = useQuery({ queryKey: ["mice-status"], queryFn: () => getStatus(), refetchInterval: 60_000 });
  const active = useMemo(() => data.filter((e) => isMiceTitle(e.title) && miceActive(e, now)), [data, now]);
  const venues = [...new Set(active.map((e) => e.venue_name))].sort();
  const filtered = active.filter((e) => (!venue || e.venue_name === venue) && (!catFilter.size || (e.category !== null && catFilter.has(e.category))) && `${e.title} ${e.description ?? ""} ${e.venue_name}`.toLowerCase().includes(query.toLowerCase()));
  const event = filtered.find((e) => e.id === selected) ?? filtered[0];
  return <div className="flex h-dvh flex-col overflow-hidden bg-background text-foreground">
    <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-2">
      <Link to="/" reloadDocument aria-label="Event Hub SG — main events" className="flex items-center gap-2"><img src={logo} alt="Event Hub SG" className="h-9 w-11 object-contain"/><span className="text-sm font-semibold">Event Hub SG</span></Link>
      <nav className="flex items-center gap-1"><Button asChild variant="ghost" size="sm"><Link to="/"><ArrowLeft/>Events</Link></Button><Button asChild variant="ghost" size="sm"><Link to="/analytics">Analytics</Link></Button><Button variant="ghost" size="icon" aria-label="Refresh MICE events" onClick={() => { void refetch(); void status.refetch(); }}><RotateCcw className={cn(isFetching && "animate-spin")}/></Button></nav>
    </header>
    <div className="shrink-0 border-b border-border px-3 py-3">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2"><h1 className="flex items-center gap-2 text-xl font-semibold"><Building2 className="size-5 text-primary"/>Singapore MICE</h1><span className="font-mono text-xs text-muted-foreground">{filtered.length}{filtered.length !== active.length ? ` of ${active.length}` : ""} upcoming events · SGT</span></div>
      <div className="relative mb-2"><Search className="absolute left-2 top-2.5 size-4 text-muted-foreground"/><input aria-label="Search MICE events" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search exhibitions & conferences" className="h-9 w-full rounded border border-border bg-background pl-8 pr-3 text-sm outline-none focus:border-ring"/></div>
      <div className="flex flex-wrap gap-1"><Button size="sm" variant={!venue ? "secondary" : "ghost"} aria-pressed={!venue} onClick={() => setVenue(null)}>All centres</Button>{venues.map((v) => <Button key={v} size="sm" variant={venue === v ? "secondary" : "ghost"} aria-pressed={venue === v} onClick={() => setVenue(venue === v ? null : v)}>{v} <span className="font-mono text-xs text-muted-foreground">{active.filter((e) => e.venue_name === v).length}</span></Button>)}</div>
      <div className="mt-1 flex flex-wrap gap-1" aria-label="Category filter"><Button size="sm" variant={!catFilter.size ? "secondary" : "ghost"} aria-pressed={!catFilter.size} onClick={() => setCatFilter(new Set())}>All categories</Button>{(["AI", "Tech", "Finance"] as const).map((c) => <Button key={c} size="sm" variant={catFilter.has(c) ? "secondary" : "ghost"} aria-pressed={catFilter.has(c)} onClick={() => setCatFilter((prev) => { const next = new Set(prev); if (next.has(c)) next.delete(c); else next.add(c); return next; })}>{c} <span className="font-mono text-xs text-muted-foreground">{active.filter((e) => e.category === c).length}</span></Button>)}</div>
    </div>
    <div className="grid min-h-0 flex-1 md:grid-cols-[minmax(0,1fr)_minmax(300px,0.65fr)]">
      <main className="min-h-0 overflow-y-auto p-3" aria-label="MICE event list">
        {!filtered.length && <p className="py-12 text-center text-sm text-muted-foreground">{query || venue ? "No matching MICE events." : "No upcoming MICE events imported yet."}</p>}
        <div className="space-y-2">{filtered.map((e) => <article key={e.id} className={cn("rounded-md border border-border bg-card p-3", miceWithinWeek(e, now) && "border-emerald-500/60 bg-emerald-500/10", event?.id === e.id && "border-primary")}>
          <div className="flex gap-3"><EventImage src={e.image_url} alt={e.title} className="h-16 w-20 shrink-0 rounded"/><div className="min-w-0 flex-1"><div className="mb-1 font-mono text-[11px] text-muted-foreground">{dateLabel(e)}{e.category && <> <CategoryPill c={e.category}/></>}{!e.date_only && <> · <TimeRange start={e.start_time} end={e.end_time}/></>}{miceWithinWeek(e, now) && <span className="ml-1 rounded-sm bg-emerald-500/20 px-1 text-[9px] font-semibold uppercase text-emerald-700 dark:text-emerald-300">This week</span>}</div><Button variant="link" className="h-auto max-w-full justify-start whitespace-normal p-0 text-left font-semibold text-foreground" onClick={() => setSelected(e.id)}>{e.title}</Button><div className="mt-1 flex items-start gap-1 text-xs text-muted-foreground"><MapPin className="mt-0.5 size-3 shrink-0"/>{e.venue_name}</div></div></div>
          <div className="mt-2 flex items-center justify-between gap-2"><span className="font-mono text-[10px] text-muted-foreground">{e.ticket_price ?? "Price unannounced"}</span><Button asChild size="sm" variant="outline"><a href={e.source_url} target="_blank" rel="noreferrer">Event website<ArrowUpRight/></a></Button></div>
          {selected === e.id && <div className="mt-3 border-t border-border pt-3 md:hidden"><p className="whitespace-pre-line text-sm leading-relaxed">{e.description ?? "Description not published."}</p><div className="mt-2 text-xs text-muted-foreground">{e.address}</div></div>}
        </article>)}</div>
        <details className="mt-4 border-t border-border pt-3"><summary className="cursor-pointer font-mono text-xs text-muted-foreground">Import status · Saturdays from 07:00 SGT</summary><div className="mt-2 divide-y divide-border">{status.data?.map((s) => <div key={s.id} className="flex flex-wrap justify-between gap-1 py-1.5 font-mono text-[10px]"><a href={s.url} target="_blank" rel="noreferrer" className="text-primary">{s.label}</a><span className="text-muted-foreground">{s.status} · {s.kept} events{s.finished_at ? ` · ${new Date(s.finished_at).toLocaleString("en-SG", { timeZone: "Asia/Singapore" })}` : ""}</span></div>)}{status.isError && <p className="text-xs text-muted-foreground">Import status temporarily unavailable.</p>}</div></details>
      </main>
      <aside className="hidden min-h-0 overflow-y-auto overscroll-contain border-l border-border p-4 md:block" aria-label="MICE event details">
        {event ? <div key={event.id}>{event.image_url && <EventImage src={event.image_url} alt={event.title} className="mb-3 aspect-video w-full rounded"/>}<h2 className="text-xl font-semibold">{event.title}</h2><div className="mt-2 font-mono text-xs text-muted-foreground">{dateLabel(event)}{event.category && <span className="ml-1"><CategoryPill c={event.category}/></span>}{!event.date_only && <div className="mt-1"><TimeRange start={event.start_time} end={event.end_time}/></div>}</div><div className="my-3 flex items-center gap-2 text-sm"><MapPin className="size-4 text-primary"/>{event.venue_name}</div>{event.address && <p className="mb-3 text-xs text-muted-foreground">{event.address}</p>}<Button asChild className="mb-4 w-full"><a href={event.source_url} target="_blank" rel="noreferrer">Event website<ArrowUpRight/></a></Button><p className="whitespace-pre-line text-sm leading-relaxed">{event.description ?? "Description not published."}</p><h3 className="mb-2 mt-5 text-xs font-semibold uppercase text-muted-foreground">Listed on</h3><div className="flex flex-col gap-1">{event.source_links.map((url) => <Button key={url} asChild variant="link" className="h-auto justify-start whitespace-normal p-0 text-left text-xs"><a href={url} target="_blank" rel="noreferrer">{new URL(url).hostname}<ArrowUpRight className="size-3"/></a></Button>)}</div></div> : <div className="py-12 text-center text-sm text-muted-foreground">No event selected.</div>}
      </aside>
    </div>
  </div>;
}