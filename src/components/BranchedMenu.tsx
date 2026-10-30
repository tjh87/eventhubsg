import { motion } from "motion/react";
import { cn } from "@/lib/utils";

export type Branch = {
  id: string;
  label: string;
  children: { id: string; label: string; count: number; dot?: string }[];
};

type Props = {
  branches: Branch[];
  selected: Set<string>;
  onToggle: (id: string) => void;
  onClear: () => void;
  total: number;
};

const ROW = 26;

const PILL =
  "inline-flex min-w-0 max-w-full items-center gap-1.5 rounded-full border px-2 py-0.5 transition-colors";
const PILL_ON = "border-primary/45 bg-accent text-accent-foreground";
const PILL_OFF =
  "border-border/70 bg-card/60 text-muted-foreground hover:border-foreground/25 hover:bg-secondary hover:text-foreground";

export function BranchedMenu({ branches, selected, onToggle, onClear, total }: Props) {
  return (
    <nav className="space-y-4 font-mono text-[12px]">
      <button
        onClick={onClear}
        aria-pressed={selected.size === 0}
        className={cn(PILL, selected.size === 0 ? PILL_ON : PILL_OFF)}
      >
        <span>All events</span>
        <span className="tabular-nums opacity-60">{total}</span>
      </button>
      {branches.map((b) => {
        const h = b.children.length * ROW;
        return (
          <div key={b.id}>
            <div className="mb-1 px-2 text-[10px] uppercase tracking-[0.14em] text-muted-foreground">{b.label}</div>
            <div className="relative pl-5">
              <svg className="pointer-events-none absolute left-2 top-0 text-border" width="14" height={h} aria-hidden>
                {b.children.map((c, i) => {
                  const y = i * ROW + ROW / 2;
                  const active = selected.has(c.id);
                  return (
                    <motion.path
                      key={c.id}
                      d={`M1 ${i === 0 ? 0 : (i - 1) * ROW + ROW / 2} V ${y - 6} Q 1 ${y} 7 ${y} H 13`}
                      fill="none"
                      strokeWidth={1}
                      className={active ? "stroke-primary" : "stroke-current"}
                      initial={{ pathLength: 0 }}
                      animate={{ pathLength: 1 }}
                      transition={{ duration: 0.4, delay: i * 0.05 }}
                    />
                  );
                })}
              </svg>
              {b.children.map((c) => {
                const active = selected.has(c.id);
                return (
                  <div key={c.id} style={{ height: ROW }} className="flex items-center">
                    <button
                      onClick={() => onToggle(c.id)}
                      aria-pressed={active}
                      className={cn(PILL, active ? PILL_ON : PILL_OFF)}
                    >
                      {c.dot && <span className={cn("size-1.5 shrink-0 rounded-full", c.dot)} />}
                      <span className="truncate">{c.label}</span>
                      <span className="shrink-0 tabular-nums opacity-60">{c.count}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </nav>
  );
}
