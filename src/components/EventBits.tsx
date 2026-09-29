import { Lock, Flame, ExternalLink } from "lucide-react";
import { cn } from "@/lib/utils";
import { SOURCE_LABEL, type EventRow } from "@/lib/events";

export const CAT_CLASS = {
  AI: "text-cat-ai border-cat-ai/30 bg-cat-ai/10",
  Tech: "text-cat-tech border-cat-tech/30 bg-cat-tech/10",
  Finance: "text-cat-finance border-cat-finance/30 bg-cat-finance/10",
} as const;

export const SRC_DOT = {
  luma: "bg-src-luma",
  eventbrite: "bg-src-eventbrite",
  meetup: "bg-src-meetup",
} as const;

export function CategoryPill({ c }: { c: EventRow["category"] }) {
  return (
    <span className={cn("rounded-sm border px-1.5 py-px font-mono text-[10px] uppercase tracking-wider", CAT_CLASS[c])}>
      {c}
    </span>
  );
}

export function ApprovalPill() {
  return (
    <span className="inline-flex items-center gap-1 rounded-sm border border-warn/40 bg-warn/10 px-1.5 py-px font-mono text-[10px] uppercase tracking-wider text-warn shadow-[0_0_12px_-2px_var(--warn)]">
      <Lock className="size-2.5" /> Approval
    </span>
  );
}

export function RsvpSignal({ n }: { n: number }) {
  const hot = n >= 150;
  return (
    <span className={cn("inline-flex items-center gap-1 font-mono text-[11px] tabular-nums", hot ? "text-primary" : "text-muted-foreground")}>
      {hot ? (
        <span className="relative flex size-1.5">
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-60" />
          <span className="relative inline-flex size-1.5 rounded-full bg-primary" />
        </span>
      ) : null}
      {hot && <Flame className="size-3" />}
      {n} going
    </span>
  );
}

export function SourceStamp({ e, compact = false }: { e: EventRow; compact?: boolean }) {
  const all = [[e.primary_source, e.source_url], ...Object.entries(e.additional_links ?? {})] as [keyof typeof SOURCE_LABEL, string][];
  return (
    <span className="flex items-center gap-1">
      {all.map(([s, url]) => (
        <a
          key={s}
          href={url}
          target="_blank"
          rel="noreferrer"
          onClick={(ev) => ev.stopPropagation()}
          className="group inline-flex items-center gap-1 rounded-sm border border-border px-1.5 py-px font-mono text-[10px] text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground"
        >
          <span className={cn("size-1.5 rounded-full", SRC_DOT[s])} />
          {compact ? SOURCE_LABEL[s].slice(0, 2) : SOURCE_LABEL[s]}
          <ExternalLink className="size-2.5 opacity-0 transition-opacity group-hover:opacity-100" />
        </a>
      ))}
    </span>
  );
}

export function fmtDate(iso: string) {
  const d = new Date(iso);
  return {
    day: d.toLocaleDateString(undefined, { weekday: "short" }),
    date: d.toLocaleDateString(undefined, { month: "short", day: "numeric" }),
    time: d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }),
  };
}
