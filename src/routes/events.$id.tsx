import { redactListing } from "@/lib/privacy";
import { Provenance } from "@/components/Provenance";
import { ExternalEventLink } from "@/components/ExternalEventLink";
import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useQuery } from "@tanstack/react-query";
import { ArrowUpRight, ChevronLeft, MapPin, Users, CalendarDays, Clock, Ticket } from "lucide-react";
import { catalog } from "@/lib/public-catalog";
import { SOURCE_LABEL, type EventRow } from "@/lib/events";
import { ApprovalPill, MrtBadge, SourceStamp, TagPill, TicketAvailability, TimeRange } from "@/components/EventBits";
import { Button } from "@/components/ui/button";
import { useNow } from "@/components/Countdown";
import { isActiveEvent, reportedRsvps } from "@/lib/analytics";
import { EventImage } from "@/components/EventImage";
import { EventContext } from "@/components/EventContext";
import { OrganiserHistory } from "@/components/OrganiserHistory";
import { PrivacyLink } from "@/components/PrivacyLink";
import { RelatedEventsStrip } from "@/components/RelatedEventsStrip";

const eventQuery = (id: string) => queryOptions({
  queryKey: ["event", id],
  queryFn: async () => {
    const { data, error } = await catalog().from("events").select("*").eq("id", id).eq("city", "Singapore").maybeSingle();
    if (error) throw error;
    return data ? redactListing(data) as EventRow : null;
  },
});

const relatedPoolQuery = queryOptions({
  queryKey: ["events-related-pool"],
  queryFn: async () => {
    const { data, error } = await catalog()
      .from("events")
      .select("id,title,start_time,end_time,venue_name,address,tags,source_url")
      .eq("city", "Singapore")
      .gte("start_time", new Date(Date.now() - 86400_000).toISOString())
      .order("start_time", { ascending: true })
      .limit(200);
    if (error) return [] as Pick<EventRow, "id" | "title" | "start_time" | "end_time" | "venue_name" | "address" | "tags" | "source_url">[];
    return (data ?? []).map(redactListing) as Pick<EventRow, "id" | "title" | "start_time" | "end_time" | "venue_name" | "address" | "tags" | "source_url">[];
  },
});

export const Route = createFileRoute("/events/$id")({
  head: () => ({
    meta: [
      { title: "Event details — Event Hub SG" },
      { name: "description", content: "Why go, host metrics, venue and RSVP link for a Singapore tech, AI or finance event." },
      { property: "og:title", content: "Event details — Event Hub SG" },
      { property: "og:description", content: "Why go, host metrics, venue and RSVP link for a Singapore event." },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: EventPage,
});

const sg = (iso: string, o: Intl.DateTimeFormatOptions) => new Date(iso).toLocaleString("en-SG", { timeZone: "Asia/Singapore", ...o });

function EventPage() {
  const { id } = Route.useParams();
  const { data: e, isLoading, error } = useQuery({ ...eventQuery(id), refetchInterval: 3 * 60_000, refetchOnWindowFocus: true });
  const { data: pool = [] } = useQuery({ ...relatedPoolQuery, staleTime: 5 * 60_000 });
  const now = useNow();
  const activePool = pool.filter((item) => isActiveEvent(item, now));

  return <div className="touch-workspace h-dvh overflow-y-auto bg-background text-foreground">
    <header className="sticky top-0 z-10 flex h-12 items-center gap-2 border-b border-border bg-background/90 px-3 backdrop-blur">
      <Link to="/" className="inline-flex items-center gap-1 font-mono text-[11px] uppercase text-muted-foreground hover:text-foreground"><ChevronLeft className="size-4" /> All events</Link>
      <div className="ml-auto"><PrivacyLink /></div>
    </header>
    {isLoading ? <p className="p-6 font-mono text-xs text-muted-foreground">Loading…</p>
      : error || !e ? <div className="p-6"><p className="font-semibold">Event not found</p><Link to="/" className="mt-2 inline-block font-mono text-xs text-primary">Back to listings</Link></div>
      : !isActiveEvent(e, now) ? <div className="p-6"><p className="font-semibold">This event has ended</p><Button asChild variant="link" className="mt-2 p-0"><Link to="/">Upcoming events</Link></Button><Button asChild variant="link"><Link to="/analytics">Analytics</Link></Button></div>
      : <Detail e={e} pool={activePool} />}
  </div>;
}

function Detail({ e, pool }: { e: EventRow; pool: readonly Pick<EventRow, "id" | "title" | "start_time" | "end_time" | "venue_name" | "address" | "tags" | "source_url">[] }) {
  const mapQ = encodeURIComponent([e.venue_name, e.address, "Singapore"].filter(Boolean).join(", "));
  const date = sg(e.start_time, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  return <main className="mx-auto max-w-5xl px-4 pb-16 pt-5 md:px-6">
    <EventImage
      src={e.image_url}
      alt={e.title}
      loading="eager"
      className="mb-5 aspect-[16/7] w-full rounded border border-border"
      poster={{
        title: e.title,
        category: e.category,
        start_time: e.start_time,
        venue_name: e.venue_name,
        address: e.address,
      }}
    />
    <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_300px]">
      <div className="min-w-0">
        {e.is_approval_required && <div className="mb-3 flex flex-wrap gap-1.5"><ApprovalPill /></div>}
        <div className="flex items-start gap-3"><h1 className="min-w-0 flex-1 text-2xl font-semibold leading-tight md:text-3xl">{e.title}</h1></div>
        <Provenance event={e} />
        {e.summary && <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{e.summary}</p>}
        <Block title="Why go">
          {e.why_go.length ? <ol className="space-y-3">{e.why_go.map((r, i) => <li key={i} className="flex gap-3 text-sm leading-relaxed"><span className="font-mono text-primary">{String(i + 1).padStart(2, "0")}</span>{r}</li>)}</ol>
            : <p className="text-sm text-muted-foreground">No highlights extracted yet.</p>}
        </Block>
        {e.description && <Block title="About"><p className="whitespace-pre-line text-sm leading-relaxed text-muted-foreground">{e.description}</p></Block>}
        <Block title="Host">
          <div className="grid grid-cols-2 gap-px overflow-hidden rounded border border-border bg-border font-mono sm:grid-cols-4">
            <Metric label="Host" value={e.host_name ?? "—"} />
            <Metric label="Followers" value={e.host_followers?.toLocaleString() ?? "—"} />
            <Metric label="Events hosted" value={e.host_event_count?.toString() ?? "—"} />
            <Metric label="Reported RSVPs" value={reportedRsvps(e)?.toLocaleString() ?? "Not published"} />
          </div>
          <EventContext event={e} />
        </Block>
        {e.tags?.length ? <Block title="Tags"><div className="flex flex-wrap gap-1.5">{e.tags.map((t) => <TagPill key={t} tag={t} />)}</div></Block> : null}
        <OrganiserHistory event={e} />
        <RelatedEventsStrip event={e} pool={pool} />
      </div>
      <aside className="space-y-4 md:sticky md:top-16 md:self-start">
        <ExternalEventLink href={e.source_url} className="flex min-h-11 flex-wrap items-center justify-center gap-1.5 rounded bg-primary px-2 py-2 text-center text-sm font-semibold text-primary-foreground hover:opacity-90">RSVP on {SOURCE_LABEL[e.primary_source]} <ArrowUpRight className="size-4 shrink-0" /></ExternalEventLink>
        <ExternalEventLink href={e.source_url} className="flex min-h-11 flex-wrap items-center justify-center gap-1.5 rounded border border-primary/40 px-2 py-2 text-center text-sm font-semibold text-primary hover:bg-primary/10"><Ticket className="size-4 shrink-0" />Get tickets{e.ticket_price ? ` · ${e.ticket_price}` : ""}</ExternalEventLink>
        <TicketAvailability e={e} />
        <div className="space-y-3 rounded border border-border bg-card p-4 text-sm">
          <Row icon={<CalendarDays className="size-4" />}>{date}</Row>
          <Row icon={<Clock className="size-4" />}><TimeRange start={e.start_time} end={e.end_time} /> <span className="text-muted-foreground">SGT</span></Row>
          <Row icon={<Ticket className="size-4" />}>{e.ticket_price ?? "Price not listed"}</Row>
          <Row icon={<Users className="size-4" />}>{e.is_approval_required ? "Host approval required" : "Open registration"}</Row>
        </div>
        <div className="rounded border border-border bg-card p-4 text-sm">
          <h3 className="mb-2 font-mono text-[10px] uppercase text-muted-foreground">Venue</h3>
          <Row icon={<MapPin className="size-4" />}><div><div>{e.venue_name ?? "Venue TBA"}</div><div className="text-muted-foreground">{[e.address, "Singapore"].filter(Boolean).join(", ")}</div><MrtBadge e={e} className="mt-1.5" /></div></Row>
          <a href={`https://www.google.com/maps/search/?api=1&query=${mapQ}`} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1 font-mono text-[11px] text-muted-foreground hover:text-foreground">Open in maps <ArrowUpRight className="size-3" /></a>
        </div>
        <div className="rounded border border-border bg-card p-4"><h3 className="mb-2 font-mono text-[10px] uppercase text-muted-foreground">Listed on</h3><SourceStamp e={e} /></div>
      </aside>
    </div>
  </main>;
}

function Block({ title, children }: { title: string; children: React.ReactNode }) { return <section className="mt-7 border-t border-border pt-4"><h2 className="mb-3 font-mono text-[10px] uppercase text-muted-foreground">{title}</h2>{children}</section>; }
function Metric({ label, value }: { label: string; value: string }) { return <div className="min-w-0 bg-card px-3 py-2.5"><div className="text-[9px] uppercase text-muted-foreground">{label}</div><div className="break-words text-sm">{value}</div></div>; }
function Row({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) { return <div className="flex items-start gap-2.5"><span className="mt-0.5 text-muted-foreground">{icon}</span><div className="min-w-0">{children}</div></div>; }
