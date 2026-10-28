import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { singaporeDay, singaporeParts } from "@/lib/mice-browsing";
import type { MiceEvent } from "@/lib/mice";

export function MiceCalendar({ events, now, selectedDate, onSelectDate }: { events: MiceEvent[]; now: number; selectedDate: string | null; onSelectDate: (date: string | null) => void }) {
  const [mode, setMode] = useState<"week" | "month">("month");
  const [offset, setOffset] = useState(0);
  const today = singaporeDay(now);
  const base = new Date(`${today}T12:00:00Z`);
  const groups = new Map<string, MiceEvent[]>();
  events.forEach((e) => { const day = singaporeParts(e.start_time).date; groups.set(day, [...(groups.get(day) ?? []), e]); });
  const start = new Date(base);
  let cells: (Date | null)[];
  let label: string;
  if (mode === "week") {
    start.setUTCDate(start.getUTCDate() - (start.getUTCDay() + 6) % 7 + offset * 7);
    cells = Array.from({ length: 7 }, (_, i) => new Date(start.getTime() + i * 86400_000));
    label = `${start.toLocaleDateString("en-SG", { timeZone: "UTC", day: "numeric", month: "short" })} – ${new Date(start.getTime() + 6 * 86400_000).toLocaleDateString("en-SG", { timeZone: "UTC", day: "numeric", month: "short" })}`;
  } else {
    start.setUTCMonth(start.getUTCMonth() + offset, 1);
    const days = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 0)).getUTCDate();
    cells = [...Array.from({ length: (start.getUTCDay() + 6) % 7 }, () => null), ...Array.from({ length: days }, (_, i) => new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), i + 1, 12)))];
    label = start.toLocaleDateString("en-SG", { timeZone: "UTC", month: "long", year: "numeric" });
  }
  return <section aria-label="MICE calendar" className="mb-3">
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
      <div className="flex gap-1">{(["week", "month"] as const).map((m) => <Button key={m} size="sm" variant={mode === m ? "secondary" : "ghost"} aria-pressed={mode === m} onClick={() => { setMode(m); setOffset(0); }}>{m === "week" ? "Week" : "Month"}</Button>)}</div>
      <div className="flex items-center gap-1"><Button size="icon" variant="ghost" aria-label="Previous calendar period" onClick={() => setOffset(offset - 1)}><ChevronLeft/></Button><Button size="sm" variant="ghost" onClick={() => setOffset(0)}>{label}</Button><Button size="icon" variant="ghost" aria-label="Next calendar period" onClick={() => setOffset(offset + 1)}><ChevronRight/></Button></div>
    </div>
    <div className="grid grid-cols-7 gap-1">{["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => <span key={day} className="text-center font-mono text-[10px] text-muted-foreground">{day}</span>)}
      {cells.map((date, i) => {
        if (!date) return <span key={`pad-${i}`}/>;
        const key = date.toISOString().slice(0, 10), items = groups.get(key) ?? [];
        return <Button key={key} variant="ghost" aria-label={`${key}: ${items.length} events`} aria-pressed={selectedDate === key} tooltip={null} onClick={() => onSelectDate(selectedDate === key ? null : key)} className={cn("h-auto min-w-0 flex-col gap-1 rounded-sm px-1 py-2", mode === "week" ? "min-h-28 justify-start" : "h-12", items.length ? "bg-primary/15" : "bg-muted/40 text-muted-foreground", key === today && "border border-primary", selectedDate === key && "ring-2 ring-ring")}><span className="text-xs">{date.getUTCDate()}</span><span className="font-mono text-[9px]">{items.length || ""}</span>{mode === "week" && items.slice(0, 2).map((e) => <span key={e.id} className="line-clamp-2 w-full whitespace-normal text-left text-[9px] leading-tight">{e.title}</span>)}</Button>;
      })}
    </div>
    {selectedDate && <div className="mt-3 flex items-center justify-between font-mono text-xs"><span>{selectedDate} · {groups.get(selectedDate)?.length ?? 0} events</span><Button size="sm" variant="ghost" onClick={() => onSelectDate(null)}>All dates</Button></div>}
  </section>;
}