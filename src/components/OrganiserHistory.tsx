import { ExternalEventLink } from "@/components/ExternalEventLink";
import { useEffect, useMemo, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowUpRight, History, Repeat2 } from "lucide-react";
import { analyticsQuery } from "@/lib/analytics-query";
import { getAnalyticsVersion } from "@/lib/status.functions";
import { organiserHistory } from "@/lib/organiser-history";
import type { AnalyticsEvent } from "@/lib/analytics";
import { useNow } from "@/components/Countdown";
import { HelpHint } from "@/components/HelpHint";
import { Button } from "@/components/ui/button";

type Props = { event: Pick<AnalyticsEvent, "id" | "title" | "host_name" | "venue_name" | "address" | "start_time" | "end_time" | "date_only"> };
const date = (iso: string) => new Date(iso).toLocaleDateString("en-SG", { timeZone: "Asia/Singapore", day: "numeric", month: "short", year: "numeric" });

export function OrganiserHistory({ event }: Props) {
  const archive = useQuery({ ...analyticsQuery, refetchInterval: 180_000, refetchOnWindowFocus: true });
  const queryClient = useQueryClient();
  const getVersion = useServerFn(getAnalyticsVersion);
  const version = useQuery({ queryKey: ["analytics-version"], queryFn: () => getVersion(), refetchInterval: 20_000 });
  const previous = useRef<string | null>(null);
  useEffect(() => {
    if (!version.data) return;
    if (previous.current !== null && previous.current !== version.data) void queryClient.invalidateQueries({ queryKey: analyticsQuery.queryKey });
    previous.current = version.data;
  }, [version.data, queryClient]);
  const now = useNow();
  const insight = useMemo(() => organiserHistory(event, archive.data ?? [], now), [event, archive.data, now]);
  return <div aria-label="Organiser insights" className="@container mt-6 space-y-5 border-t border-border pt-4">
    <section aria-label="Host track record">
      <h3 className="mb-2 flex items-center gap-1.5 font-mono text-[10px] uppercase text-muted-foreground"><History className="size-3.5 text-primary"/>Host track record<HelpHint label="Host track record">Based on retained Singapore listings with the same published organiser name, not the organiser’s lifetime history. RSVP figures are source-reported, not verified attendance.</HelpHint></h3>
      {archive.isError ? <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">History temporarily unavailable<Button size="sm" variant="ghost" onClick={() => void archive.refetch()}>Retry</Button></div>
        : archive.isPending ? <p className="text-xs text-muted-foreground">Loading organiser history…</p>
        : !insight.hostKnown ? <p className="text-xs text-muted-foreground">Organiser not published.</p>
        : <><div className="grid grid-cols-1 gap-2 @min-[240px]:grid-cols-3">
          <Stat label="Past events" value={String(insight.history.length)}/>
          <Stat label="Avg. RSVPs" value={insight.audience.average === null ? "—" : Math.round(insight.audience.average).toLocaleString()}/>
          <div><Stat label="Repeat rate" value={insight.repeatRate === null ? "—" : `${Math.round(insight.repeatRate)}%`}/><HelpHint label="Repeat rate">Share of this organiser’s past archived events belonging to a detected series with at least two past editions. This is event recurrence, not repeat attendees; attendee identities are not available.</HelpHint></div>
        </div><p className="mt-2 font-mono text-[10px] text-muted-foreground">{insight.history.length ? `${insight.audience.reported} of ${insight.history.length} events report RSVPs · attendance unverified` : "No past events in the retained archive."}</p>
        {insight.history.length > 0 && <details className="mt-3"><summary className="cursor-pointer text-xs text-primary">Recent past events · {insight.history.length}</summary><Editions events={insight.history}/></details>}</>}
    </section>
    {!archive.isPending && !archive.isError && <section aria-label="Event series" className="border-t border-border pt-3" key={event.id}>
      <h3 className="mb-2 flex items-center gap-1.5 font-mono text-[10px] uppercase text-muted-foreground"><Repeat2 className="size-3.5 text-primary"/>Event series<HelpHint label="Event series">Likely editions share a published organiser, venue and title after removing edition numbers, cadence and date suffixes. Matching is conservative and not organiser-confirmed.</HelpHint></h3>
      {insight.editions.length ? <><p className="text-xs font-medium">{insight.editions.length} past {insight.editions.length === 1 ? "edition" : "editions"} · likely recurring series</p><Editions events={insight.editions}/></> : <p className="text-xs text-muted-foreground">{insight.hostKnown ? "No matching past editions in the archive." : "Series unavailable without a published organiser."}</p>}
    </section>}
  </div>;
}
function Stat({ label, value }: { label: string; value: string }) {
  return <div className="min-w-0"><div className="font-mono text-lg font-semibold tabular-nums text-foreground">{value}</div><div className="text-[10px] text-muted-foreground">{label}</div></div>;
}
function Editions({ events }: { events: AnalyticsEvent[] }) {
  return <div className="mt-2 max-h-64 overflow-y-auto overscroll-contain divide-y divide-border">{events.map((event) => <div key={event.id} className="py-2">
    <Button asChild variant="link" className="h-auto w-full justify-start whitespace-normal p-0 text-left text-xs"><ExternalEventLink href={event.source_url} fallback={event.title}>{event.title}<ArrowUpRight className="size-3 shrink-0"/></ExternalEventLink></Button>
    <p className="mt-1 font-mono text-[10px] text-muted-foreground">{date(event.start_time)} · {event.venue_name ?? "Venue unannounced"}{event.rsvp_count > 0 ? ` · ${event.rsvp_count.toLocaleString()} reported RSVPs` : ""}</p>
  </div>)}</div>;
}