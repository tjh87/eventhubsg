import { useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { singaporeDay } from "@/lib/mice-browsing";
import type { MiceEvent } from "@/lib/mice";
import { groupBySingaporeDay, miceCalendarGroups } from "@/lib/mice-calendar";
import { ClusterMark } from "@/components/Marks";
import { CalendarDensityDots } from "@/components/CalendarDensityDots";

export function MiceCalendar({ events, otherEvents = [], now, selectedDate, onSelectDate, renderEvent }: { events: MiceEvent[]; otherEvents?: readonly { id: string; title: string; start_time: string; venue_name: string | null; category: "AI" | "Tech" | "Finance" }[]; now: number; selectedDate: string | null; onSelectDate: (date: string | null) => void; renderEvent: (event: MiceEvent) => ReactNode }) {
  const [mode, setMode] = useState<"week" | "month">("month");
  const [offset, setOffset] = useState(0);
  const today = singaporeDay(now);
  const base = new Date(`${today}T12:00:00Z`);
  const groups = groupBySingaporeDay(events);
  const others = groupBySingaporeDay(otherEvents);
  const hasOthers = otherEvents.length > 0;
  const start = new Date(base);
  let cells: (Date | null)[];
  let label: string;
  if (mode === "week") {
    start.setUTCDate(start.getUTCDate() - (start.getUTCDay() + 6) % 7 + offset * 7);
    cells = Array.from({ length: 7 }, (_, i) => new Date(start.getTime() + i * 86400_000));
    label = `${start.toLocaleDateString("en-SG", { timeZone: "UTC", day: "numeric", month: "short" })} – ${new Date(start.getTime() + 6 * 86400_000).toLocaleDateString("en-SG", { timeZone: "UTC", day: "numeric", month: "short" })}`;
  } else {
    start.setUTCDate(1);
    start.setUTCMonth(start.getUTCMonth() + offset);
    const days = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 0)).getUTCDate();
    cells = [...Array.from({ length: (start.getUTCDay() + 6) % 7 }, () => null), ...Array.from({ length: days }, (_, i) => new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), i + 1, 12)))];
    label = start.toLocaleDateString("en-SG", { timeZone: "UTC", month: "long", year: "numeric" });
  }
  const dates = cells.filter((date): date is Date => date !== null);
  const from = dates[0]?.toISOString().slice(0, 10) ?? today;
  const to = dates[dates.length - 1]?.toISOString().slice(0, 10) ?? today;
  const weeks = miceCalendarGroups(events, from, to, selectedDate);
  const count = weeks.reduce((sum, w) => sum + w.clusters.reduce((n, c) => n + c.events.length, 0), 0);
  const move = (delta: number) => { setOffset((old) => old + delta); onSelectDate(null); };
  const shortDate = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString("en-SG", { timeZone: "UTC", day: "numeric", month: "short" });
  return <section aria-label="MICE calendar" className="mb-3">
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
      <div className="flex gap-1">{(["week", "month"] as const).map((m) => <Button key={m} size="sm" variant={mode === m ? "secondary" : "ghost"} aria-pressed={mode === m} onClick={() => { setMode(m); setOffset(0); onSelectDate(null); }}>{m === "week" ? "Week" : "Month"}</Button>)}</div>
      <div className="flex min-w-0 items-center gap-1"><Button size="icon" variant="ghost" aria-label="Previous calendar period" onClick={() => move(-1)}><ChevronLeft/></Button><Button size="sm" variant="ghost" title="Return to current period" onClick={() => { setOffset(0); onSelectDate(null); }}>{label}</Button><Button size="icon" variant="ghost" aria-label="Next calendar period" onClick={() => move(1)}><ChevronRight/></Button></div>
    </div>
    <div className="grid grid-cols-7 gap-1">{["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => <span key={day} className="text-center font-mono text-[10px] text-muted-foreground">{day}</span>)}
      {cells.map((date, i) => {
        if (!date) return <span key={`pad-${i}`}/>;
        const key = date.toISOString().slice(0, 10), items = groups.get(key) ?? [], extra = others.get(key) ?? [];
        const label = `${key}: ${items.length} expo events${extra.length ? ` · ${extra.length} from other sources` : ""}`;
        return <Button key={key} variant="ghost" aria-label={label} aria-pressed={selectedDate === key} tooltip={null} onClick={() => onSelectDate(selectedDate === key ? null : key)} className={cn("h-auto min-w-0 flex-col gap-0.5 rounded-sm px-1 py-1", mode === "week" ? "min-h-28 justify-start" : "h-12", items.length ? "bg-primary/15" : "bg-muted/40 text-muted-foreground", key === today && "border border-primary", selectedDate === key && "ring-2 ring-ring")}><span className="text-xs">{date.getUTCDate()}</span><span className="font-mono text-[9px]">{items.length || ""}</span><CalendarDensityDots events={items} secondary={extra}/>{mode === "week" && items.slice(0, 2).map((e) => <span key={e.id} className="line-clamp-2 w-full whitespace-normal text-left text-[9px] leading-tight">{e.title}</span>)}</Button>;
      })}
    </div>
    {hasOthers && <div className="mt-1.5 flex flex-wrap items-center gap-3 font-mono text-[9px] text-muted-foreground"><span className="flex items-center gap-1"><span className="size-1 rounded-full bg-muted-foreground ring-1 ring-background/70"/>expo listing</span><span className="flex items-center gap-1"><span className="size-0.5 rounded-full bg-muted-foreground opacity-60 ring-1 ring-background/70"/>other sources</span></div>}
    {selectedDate && <div className="mt-3 flex items-center justify-between font-mono text-xs"><span>{selectedDate} · {(groups.get(selectedDate)?.length ?? 0) + (others.get(selectedDate)?.length ?? 0)} events</span><Button size="sm" variant="ghost" onClick={() => onSelectDate(null)}>All dates</Button></div>}
    {selectedDate && (others.get(selectedDate)?.length ?? 0) > 0 && <section aria-label="Other events this day" className="mt-3 rounded-md border border-border p-2">
      <h3 className="mb-2 flex items-center justify-between font-mono text-xs font-semibold"><span>Luma · Eventbrite · Meetup</span><CalendarDensityDots events={others.get(selectedDate) ?? []}/></h3>
      <ul className="space-y-1">{(others.get(selectedDate) ?? []).map((e) => <li key={e.id}><Link to="/events/$id" params={{ id: e.id }} className="flex items-center gap-2 rounded-sm px-1 py-1 text-xs hover:bg-muted"><span className={cn("size-1.5 shrink-0 rounded-full", e.category === "AI" ? "bg-cat-ai" : e.category === "Tech" ? "bg-cat-tech" : "bg-cat-finance")}/><span className="shrink-0 font-mono text-[10px] text-muted-foreground">{new Date(e.start_time).toLocaleTimeString("en-SG", { timeZone: "Asia/Singapore", hour: "2-digit", minute: "2-digit", hour12: false })}</span><span className="min-w-0 flex-1 truncate">{e.title}</span>{e.venue_name && <span className="hidden max-w-[35%] truncate text-[10px] text-muted-foreground sm:inline">{e.venue_name}</span>}</Link></li>)}</ul>
    </section>}
    <div className="mt-4 border-t border-border pt-3">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h2 className="text-sm font-semibold">By week & cluster</h2><span className="font-mono text-[10px] text-muted-foreground">{count} events · SGT</span></div>
      {weeks.map(({ week, clusters }) => <section key={week} aria-label={`Week of ${shortDate(week)}`} className="mb-5"><h3 className="mb-3 border-b border-border pb-2 font-mono text-xs font-semibold">Week of {shortDate(week)}</h3>{clusters.map((cluster) => <section key={cluster.id} aria-label={cluster.label} className="mb-4"><div className="mb-2 flex items-start justify-between gap-2"><h4 className="flex items-center gap-1.5 text-xs font-semibold text-primary"><ClusterMark id={cluster.id} className="size-3.5"/>{cluster.label}</h4><span className="shrink-0 font-mono text-[10px] text-muted-foreground">{cluster.events.length}</span></div><div className="space-y-2">{cluster.events.map(renderEvent)}</div></section>)}</section>)}
      {!count && <p className="py-6 text-center text-xs text-muted-foreground">No events start in this period with these filters.</p>}
    </div>
  </section>;
}