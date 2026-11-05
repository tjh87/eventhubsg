import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import type { ChartType, DataPoint } from "@/lib/analytics";

export function AnalyticsChart({ data, type, onSelect, selected, markFor }: {
  data: DataPoint[]; type: ChartType; onSelect: (point: DataPoint) => void; selected?: string | readonly string[] | undefined;
  markFor?: ((point: DataPoint) => ReactNode) | undefined;
}) {
  const isSelected = (id: string) => typeof selected === "string" ? selected === id : selected?.includes(id) ?? false;
  const total = data.reduce((n, p) => n + p.value, 0);
  const maximum = Math.max(1, ...data.map((p) => p.value));
  const action = (p: DataPoint) => ({ role: "button", tabIndex: 0, "aria-label": `${p.label}: ${p.value} events`,
    onClick: () => onSelect(p), onKeyDown: (e: React.KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelect(p); } } });
  if (!total) return <div className="flex h-40 items-center justify-center font-mono text-xs text-muted-foreground">No events in this window</div>;
  if (type === "table") return <div className="min-h-40 overflow-x-auto"><table className="w-full text-left font-mono text-xs">
    <thead className="text-[10px] uppercase text-muted-foreground"><tr><th className="pb-1.5">Group</th><th className="pb-1.5 text-right">Events</th><th className="pb-1.5 text-right">Share</th><th className="pb-1.5 text-right">RSVPs</th></tr></thead>
    <tbody>{data.map((p) => <tr key={p.id} className="border-t border-border"><td className="max-w-44 py-1"><Button variant="ghost" {...(p.tooltip ? { tooltip: p.tooltip } : {})} className="h-auto w-full justify-start gap-1.5 whitespace-normal px-0 text-left text-xs" onClick={() => onSelect(p)}>{markFor?.(p)}{p.label}</Button></td><td className="text-right">{p.value}</td><td className="text-right">{p.percentage.toFixed(1)}%</td><td className="text-right">{p.secondaryValue.toLocaleString()}</td></tr>)}</tbody>
  </table></div>;
  if (type === "bar_h") return <div className="flex min-h-40 flex-col justify-center gap-1.5">{data.map((p) => <Button key={p.id} {...(p.tooltip ? { tooltip: p.tooltip } : {})} variant={isSelected(p.id) ? "secondary" : "ghost"} className="h-auto w-full flex-col items-stretch gap-1 px-1 py-0.5" onClick={() => onSelect(p)} title={`${p.value} events · ${p.percentage.toFixed(1)}% · ${p.secondaryValue} RSVPs`}>
    <span className="flex justify-between gap-2 text-xs"><span className="flex min-w-0 items-center gap-1.5">{markFor?.(p)}<span className="truncate">{p.label}</span></span><span className="shrink-0 font-mono">{p.value} <span className="text-muted-foreground">/ {p.percentage.toFixed(0)}%</span></span></span>
    <svg viewBox="0 0 300 8" className="h-2! w-full!" preserveAspectRatio="none" aria-hidden="true"><rect width="300" height="8" rx="2" fill="var(--secondary)"/><rect width={300 * p.value / maximum} height="8" rx="2" fill={p.color}/></svg>
  </Button>)}</div>;
  if (type === "donut" || type === "pie") {
    let accumulated = 0;
    return <div className="flex min-h-40 flex-col items-center gap-2 sm:flex-row">
      <svg viewBox="0 0 140 140" className="h-32 w-32 shrink-0" aria-label={`${total} events by group`}>
        {type === "donut" && <circle cx="70" cy="70" r="50" fill="none" stroke="var(--secondary)" strokeWidth="14"/>}
        {data.filter((p) => p.value > 0).map((p) => {
          const share = p.value / total; const start = accumulated; accumulated += share;
          if (type === "donut") return <circle key={p.id} {...action(p)} className="cursor-pointer outline-none focus:opacity-60 hover:opacity-75" cx="70" cy="70" r="50" fill="none" stroke={p.color} strokeWidth={isSelected(p.id) ? 18 : 14} strokeDasharray={`${share * 2 * Math.PI * 50} ${2 * Math.PI * 50}`} strokeDashoffset={-start * 2 * Math.PI * 50} transform="rotate(-90 70 70)"><title>{`${p.label}: ${p.value} events · ${p.secondaryValue} RSVPs`}</title></circle>;
          if (share === 1) return <circle key={p.id} {...action(p)} cx="70" cy="70" r="58" fill={p.color}><title>{`${p.label}: ${p.value}`}</title></circle>;
          const a = start * 2 * Math.PI - Math.PI / 2; const b = accumulated * 2 * Math.PI - Math.PI / 2;
          const d = `M70 70 L${70 + 58 * Math.cos(a)} ${70 + 58 * Math.sin(a)} A58 58 0 ${share > .5 ? 1 : 0} 1 ${70 + 58 * Math.cos(b)} ${70 + 58 * Math.sin(b)} Z`;
          return <path key={p.id} {...action(p)} d={d} fill={p.color} className="cursor-pointer outline-none hover:opacity-75 focus:opacity-60"><title>{`${p.label}: ${p.value} events`}</title></path>;
        })}
        {type === "donut" && <><text x="70" y="70" textAnchor="middle" fill="var(--foreground)" fontSize="24" fontFamily="var(--font-mono)">{total}</text><text x="70" y="88" textAnchor="middle" fill="var(--muted-foreground)" fontSize="9">EVENTS</text></>}
      </svg>
      <div className="w-full min-w-0">{data.map((p) => <Button key={p.id} onClick={() => onSelect(p)} variant={isSelected(p.id) ? "secondary" : "ghost"} className="h-auto w-full justify-between gap-2 px-1 py-0.5 text-xs">
        <span className="flex min-w-0 items-center gap-2"><svg width="8" height="8" className="shrink-0" aria-hidden="true"><circle cx="4" cy="4" r="4" fill={p.color}/></svg>{markFor?.(p)}<span className="truncate">{p.label}</span></span>
        <span className="shrink-0 text-right font-mono">{p.value} <span className="text-muted-foreground">/ {p.percentage.toFixed(1)}%</span><span className="block text-[9px] text-muted-foreground">{p.secondaryValue.toLocaleString()} RSVPs</span></span>
      </Button>)}</div>
    </div>;
  }
  const spacing = 300 / Math.max(data.length, 1);
  const points = data.map((p, i) => ({ x: (i + .5) * spacing, y: 150 - p.value / maximum * 120, p }));
  return <div className="min-h-40"><svg viewBox="0 0 300 180" className="h-40 w-full" aria-label="Event frequency chart">
    {[30, 70, 110, 150].map((y) => <line key={y} x1="0" y1={y} x2="300" y2={y} stroke="var(--border)" strokeDasharray="3 4"/>)}
    {type === "line" && <><polygon points={`${points[0]?.x ?? 0},150 ${points.map(({ x, y }) => `${x},${y}`).join(" ")} ${points.at(-1)?.x ?? 300},150`} fill="var(--analytics-tech)" opacity=".12"/><polyline points={points.map(({ x, y }) => `${x},${y}`).join(" ")} fill="none" stroke="var(--analytics-tech)" strokeWidth="2"/></>}
    {points.map(({ x, y, p }) => <g key={p.id} {...action(p)} className="cursor-pointer outline-none hover:opacity-70 focus:opacity-60">
      <title>{p.tooltip ?? (p.label + ": " + p.value + " events · " + p.secondaryValue + " RSVPs")}</title>
      {type === "line" ? <circle cx={x} cy={y} r={isSelected(p.id) ? 6 : 4} fill={p.color}/> : <rect x={x - spacing * .28} y={y} width={spacing * .56} height={150 - y} rx="2" fill={p.color}/>}
      <text x={x} y={Math.max(12, y - 7)} textAnchor="middle" fontSize="10" fill="var(--foreground)" fontFamily="var(--font-mono)">{p.value}</text>
      <text x={x} y="168" textAnchor="middle" fontSize="8" fill="var(--muted-foreground)">{p.label.split(" · ")[0]?.slice(0, 10)}</text>
    </g>)}
  </svg></div>;
}