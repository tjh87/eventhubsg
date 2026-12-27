import { Lock, Flame, ExternalLink, TicketCheck, ArrowRight, TrainFront } from "lucide-react";
import { cn } from "@/lib/utils";
import { SOURCE_LABEL, type EventRow } from "@/lib/events";
import { MiceMark } from "@/components/Marks";
import type { FeedEvent } from "@/lib/workspace-events";
import { exactRsvpCount } from "@/lib/rsvp-counts";
import { miceEndDay } from "@/lib/mice-dates";
import { nearestMrt } from "@/lib/singapore-discovery";

export const CAT_CLASS = {
  AI: "text-cat-ai border-cat-ai/40 bg-cat-ai/15",
  Tech: "text-cat-tech border-cat-tech/40 bg-cat-tech/15",
  Finance: "text-cat-finance border-cat-finance/40 bg-cat-finance/15",
  Other: "text-muted-foreground border-border bg-secondary",
} as const;

/** Soft 1px border glow tinted to the event domain, applied on hover/selection. */
export const CAT_GLOW = {
  AI: "hover:border-cat-ai/80 hover:ring-1 hover:ring-cat-ai/25 hover:shadow-[0_0_24px_-2px_var(--cat-ai)]",
  Tech: "hover:border-glow-tech/80 hover:ring-1 hover:ring-glow-tech/25 hover:shadow-[0_0_24px_-2px_var(--glow-tech)]",
  Finance: "hover:border-glow-finance/80 hover:ring-1 hover:ring-glow-finance/25 hover:shadow-[0_0_24px_-2px_var(--glow-finance)]",
  Other: "hover:border-foreground/30 hover:ring-1 hover:ring-foreground/10",
} as const;

/** Selected-card ring + glow tinted to the event domain. */
export const CAT_GLOW_ACTIVE = {
  AI: "border-cat-ai/80 ring-1 ring-cat-ai/35 shadow-[0_0_26px_-2px_var(--cat-ai)]",
  Tech: "border-glow-tech/80 ring-1 ring-glow-tech/35 shadow-[0_0_26px_-2px_var(--glow-tech)]",
  Finance: "border-glow-finance/80 ring-1 ring-glow-finance/35 shadow-[0_0_26px_-2px_var(--glow-finance)]",
  Other: "border-primary/70 ring-1 ring-primary/35",
} as const;

/** Amber glow for MICE listings regardless of their classified category. */
export const MICE_GLOW = "hover:border-glow-mice/80 hover:ring-1 hover:ring-glow-mice/25 hover:shadow-[0_0_24px_-2px_var(--glow-mice)]";
export const MICE_GLOW_ACTIVE = "border-glow-mice/80 ring-1 ring-glow-mice/35 shadow-[0_0_26px_-2px_var(--glow-mice)]";

/** Glassmorphic overlay badge tint per domain, for thumbnail covers. */
export const CAT_GLASS = {
  AI: "border-cat-ai/50 text-cat-ai",
  Tech: "border-cat-tech/50 text-cat-tech",
  Finance: "border-glow-finance/50 text-glow-finance",
  Other: "border-border text-muted-foreground",
} as const;

export const CAT_SOLID = {
  AI: "border-cat-ai bg-cat-ai text-background",
  Tech: "border-cat-tech bg-cat-tech text-background",
  Finance: "border-cat-finance bg-cat-finance text-background",
} as const;

/** Left-edge accent for compact mobile rows, tinted to the event domain. */
export const CAT_EDGE = {
  AI: "border-l-cat-ai",
  Tech: "border-l-glow-tech",
  Finance: "border-l-glow-finance",
  Other: "border-l-primary",
} as const;

const TAG_CLASSES = [
  "text-pill-1 border-pill-1/40 bg-pill-1/15",
  "text-pill-2 border-pill-2/40 bg-pill-2/15",
  "text-pill-3 border-pill-3/40 bg-pill-3/15",
  "text-pill-4 border-pill-4/40 bg-pill-4/15",
  "text-pill-5 border-pill-5/40 bg-pill-5/15",
  "text-pill-6 border-pill-6/40 bg-pill-6/15",
] as const;

export function tagClass(tag: string) {
  let h = 0;
  for (const ch of tag.toLowerCase()) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return TAG_CLASSES[h % TAG_CLASSES.length];
}

export function TagPill({ tag, size = "sm" }: { tag: string; size?: "xs" | "sm" }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border font-medium",
        size === "xs" ? "px-2 py-px text-[10px]" : "px-2.5 py-0.5 text-[11px]",
        tagClass(tag),
      )}
    >
      #{tag}
    </span>
  );
}

export const SRC_DOT = {
  luma: "bg-src-luma",
  eventbrite: "bg-src-eventbrite",
  meetup: "bg-src-meetup",
  mice: "bg-go",
} as const;

export function CategoryPill({ c }: { c: FeedEvent["category"] }) {
  return (
    <span
      className={cn(
        "rounded-full border px-2 py-px font-mono text-[10px] font-semibold uppercase tracking-wider",
        CAT_CLASS[c],
      )}
    >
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
  if (!exactRsvpCount(n)) return null;
  const hot = n >= 150;
  return (
    <span
      title="Source-reported RSVPs at the latest import, not verified turnout; counts from other platforms are not added"
      className={cn(
        "inline-flex items-center gap-1 font-mono text-[11px] tabular-nums",
        hot ? "text-primary" : "text-muted-foreground",
      )}
    >
      {hot ? (
        <span className="relative flex size-1.5">
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-60" />
          <span className="relative inline-flex size-1.5 rounded-full bg-primary" />
        </span>
      ) : null}
      {hot && <Flame className="size-3" />}
      {n.toLocaleString()} RSVPs
    </span>
  );
}

export function SourceStamp({ e, compact = false }: { e: FeedEvent; compact?: boolean }) {
  const all = [
    [e.primary_source, e.source_url],
    ...Object.entries(e.additional_links ?? {}).filter(([s]) => s !== e.primary_source),
  ] as [keyof typeof SOURCE_LABEL, string][];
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
          {s === "mice" ? (
            <MiceMark className="size-3" />
          ) : (
            <span className={cn("size-1.5 rounded-full", SRC_DOT[s])} />
          )}
          {SOURCE_LABEL[s]}
          <ExternalLink className="size-2.5 opacity-0 transition-opacity group-hover:opacity-100" />
        </a>
      ))}
    </span>
  );
}

export function TicketAvailability({ e, compact = false }: { e: Pick<EventRow, "tickets_remaining" | "tickets_sold">; compact?: boolean }) {
  const remaining = e.tickets_remaining;
  const sold = e.tickets_sold;
  if (remaining === null && sold === null) return null;
  const soldOut = remaining === 0;
  const label =
    remaining !== null
      ? soldOut
        ? "Sold out"
        : `${remaining.toLocaleString()} left`
      : `${sold?.toLocaleString()} sold`;
  return (
    <span
      title="Current source-reported availability from the latest scrape"
      className={cn(
        "inline-flex items-center gap-1 rounded-full border font-mono font-semibold tabular-nums",
        compact ? "px-1.5 py-px text-[9px]" : "px-2.5 py-1 text-[11px]",
        soldOut
          ? "border-destructive/40 bg-destructive/10 text-destructive"
          : "border-primary/40 bg-primary/10 text-primary",
      )}
    >
      <TicketCheck className={compact ? "size-2.5" : "size-3"} />
      {label} <span className="font-normal opacity-70">· source</span>
    </span>
  );
}

export function MiceEndDate({ event }: { event: { start_time: string; end_time?: string | null; date_only?: boolean } }) {
  const day = miceEndDay(event);
  const label = day ? new Date(`${day}T12:00:00Z`).toLocaleDateString("en-SG", { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" }) : "unannounced";
  return <span className="inline-block">Ends {label}</span>;
}

/** Start → end time with a green arrow; shows "end TBA" when no end is published. */
export function TimeRange({ start, end, className }: { start: string; end: string | null | undefined; className?: string }) {
  const s = fmtDate(start).time;
  return (
    <span className={cn("inline-flex items-center gap-1", className)}>
      {s}
      <ArrowRight aria-label="to" className="size-3 shrink-0 text-go" strokeWidth={3} />
      {end ? fmtDate(end).time : "end TBA"}
    </span>
  );
}

export function fmtDate(iso: string) {
  const d = new Date(iso);
  return {
    day: d.toLocaleDateString("en-SG", { timeZone: "Asia/Singapore", weekday: "short" }),
    fullDay: d.toLocaleDateString("en-SG", { timeZone: "Asia/Singapore", weekday: "long" }),
    date: d.toLocaleDateString("en-SG", {
      timeZone: "Asia/Singapore",
      month: "short",
      day: "numeric",
    }),
    time: d.toLocaleTimeString("en-SG", {
      timeZone: "Asia/Singapore",
      hour: "numeric",
      minute: "2-digit",
    }),
  };
}

/** Compact nearest MRT / hub badge derived from venue and address clues. */
export function MrtBadge({
  e,
  className,
}: {
  e: { venue_name?: string | null; address?: string | null; tags?: string[] | null; description?: string | null; summary?: string | null };
  className?: string;
}) {
  const mrt = nearestMrt(e);
  if (!mrt) return null;
  return (
    <span
      title={`Nearest MRT hub (derived from published venue): ${mrt}`}
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-sm border border-border/80 bg-secondary/70 px-1.5 py-px font-mono text-[9px] text-muted-foreground",
        className,
      )}
    >
      <TrainFront className="size-2.5 shrink-0 text-primary" aria-hidden="true" />
      {mrt}
    </span>
  );
}
