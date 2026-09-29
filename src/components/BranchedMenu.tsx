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

const ROW = 28;

export function BranchedMenu({ branches, selected, onToggle, onClear, total }: Props) {
  return (
    <nav className="space-y-4 font-mono text-[12px]">
      <button
        onClick={onClear}
        className={cn(
          "flex w-full items-center justify-between rounded px-2 py-1.5 transition-colors",
          selected.size === 0 ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:text-foreground",
        )}
      >
        <span>All events</span>
        <span className="tabular-nums opacity-70">{total}</span>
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
                  <button
                    key={c.id}
                    onClick={() => onToggle(c.id)}
                    style={{ height: ROW }}
                    className={cn(
                      "flex w-full items-center gap-2 rounded px-2 text-left transition-colors",
                      active ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:bg-secondary hover:text-foreground",
                    )}
                  >
                    {c.dot && <span className={cn("size-1.5 rounded-full", c.dot)} />}
                    <span className="flex-1 truncate">{c.label}</span>
                    <span className="tabular-nums opacity-60">{c.count}</span>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </nav>
  );
}
