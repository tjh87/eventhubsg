import { Button } from "@/components/ui/button";
import { EMPTY_MICE_WHEN, singaporeDay, weekendOffsets, type MiceWhen } from "@/lib/mice-browsing";

export function MiceDateFilters({ value, onChange, now }: { value: MiceWhen; onChange: (value: MiceWhen) => void; now: number }) {
  const patch = (next: Partial<MiceWhen>) => onChange({ ...value, ...next });
  const input = "h-8 w-full min-w-0 rounded border border-input bg-secondary/60 px-2 font-mono text-[11px] outline-none focus:border-ring";
  return <section className="mb-4 space-y-3 border-b border-border pb-4">
    <div className="flex items-center justify-between font-mono text-[10px] uppercase text-muted-foreground"><span>When · Singapore time</span><Button size="sm" variant="ghost" onClick={() => onChange(EMPTY_MICE_WHEN)}>Clear</Button></div>
    <div className="flex flex-wrap gap-1">{presets(now).map((p) => <Button key={p.id} size="sm" variant={value.preset === p.id ? "secondary" : "outline"} aria-pressed={value.preset === p.id} className="h-auto rounded-full px-2 py-0.5 font-mono text-[10px] uppercase tracking-wide" onClick={() => patch(value.preset === p.id ? { from: "", to: "", preset: "" } : { from: singaporeDay(now, p.start), to: singaporeDay(now, p.end), preset: p.id })}>{p.label}</Button>)}</div>
    <div className="grid grid-cols-2 gap-2">{([['from', 'From date'], ['to', 'To date']] as const).map(([key, label]) => <label key={key} className="space-y-1 text-xs text-muted-foreground"><span>{label}</span><input type="date" aria-label={label} value={value[key]} onChange={(e) => patch({ [key]: e.target.value, preset: "" })} className={input}/></label>)}</div>
    <div className="flex flex-wrap gap-1">{[{ label: "Breakfast", from: "06:00", to: "09:29" }, { label: "Morning", from: "06:00", to: "11:59" }, { label: "Lunch", from: "11:30", to: "13:59" }, { label: "Afternoon", from: "12:00", to: "17:59" }, { label: "After work", from: "17:30", to: "20:59" }, { label: "Evening", from: "18:00", to: "23:59" }].map((p) => { const on = value.timeFrom === p.from && value.timeTo === p.to; return <Button key={p.label} size="sm" variant={on ? "secondary" : "outline"} aria-pressed={on} className="h-auto rounded-full px-2 py-0.5 font-mono text-[10px] uppercase tracking-wide" onClick={() => patch(on ? { timeFrom: "", timeTo: "" } : { timeFrom: p.from, timeTo: p.to })}>{p.label}</Button>; })}</div>
    <div className="grid grid-cols-2 gap-2">{([['timeFrom', 'Starts after'], ['timeTo', 'Starts before']] as const).map(([key, label]) => <label key={key} className="space-y-1 text-xs text-muted-foreground"><span>{label}</span><input type="time" aria-label={label} value={value[key]} onChange={(e) => patch({ [key]: e.target.value })} className={input}/></label>)}</div>
  </section>;
}
function presets(now: number) {
  const d = (new Date(`${singaporeDay(now, 0)}T12:00:00Z`).getUTCDay() + 6) % 7; // Mon=0
  const [ws, we] = weekendOffsets(d, 0);
  const [nws, nwe] = weekendOffsets(d, 7);
  return [
    { id: "today", label: "Today", start: 0, end: 0 },
    { id: "tomorrow", label: "Tomorrow", start: 1, end: 1 },
    { id: "weekend", label: "This weekend", start: ws, end: we },
    { id: "thisweek", label: "This week", start: 0, end: 6 - d },
    { id: "nextweek", label: "Next week", start: 7 - d, end: 13 - d },
    { id: "nextweekend", label: "Next weekend", start: nws, end: nwe },
    { id: "week", label: "7 days", start: 0, end: 6 },
    { id: "14d", label: "14 days", start: 0, end: 13 },
    { id: "21d", label: "3 weeks", start: 0, end: 20 },
  ];
}
