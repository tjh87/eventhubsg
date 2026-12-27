import { Link } from "@tanstack/react-router";
import { CalendarDays, MapPin } from "lucide-react";
import { relatedEvents } from "@/lib/singapore-discovery";
import { cn } from "@/lib/utils";

export type RelatedEventItem = {
  id: string;
  title: string;
  start_time: string;
  venue_name?: string | null;
  address?: string | null;
  date_only?: boolean;
  tags?: string[] | null;
  description?: string | null;
  summary?: string | null;
  source_url?: string;
};

function fmtTime(e: RelatedEventItem) {
  if (e.date_only) {
    return new Date(e.start_time).toLocaleDateString("en-SG", {
      timeZone: "Asia/Singapore",
      day: "numeric",
      month: "short",
    });
  }
  return new Date(e.start_time).toLocaleString("en-SG", {
    timeZone: "Asia/Singapore",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function RelatedEventsStrip<T extends RelatedEventItem>({
  event,
  pool,
  onSelect,
  className,
}: {
  event: T;
  pool: readonly T[];
  onSelect?: (id: string) => void;
  className?: string;
}) {
  const { sameVenue, sameDay } = relatedEvents(event, pool, 3);
  if (!sameVenue.length && !sameDay.length) return null;

  const renderItem = (item: T) => {
    const inner = (
      <>
        <div className="line-clamp-1 text-xs font-medium text-foreground">{item.title}</div>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[10px] text-muted-foreground">
          <span>{fmtTime(item)} SGT</span>
          {item.venue_name && <span className="truncate">{item.venue_name}</span>}
        </div>
      </>
    );
    if (onSelect) {
      return (
        <button
          key={item.id}
          type="button"
          onClick={() => onSelect(item.id)}
          className="w-full rounded border border-border bg-card px-2.5 py-2 text-left transition-colors hover:border-primary/50 hover:bg-accent/40"
        >
          {inner}
        </button>
      );
    }
    if (item.id.startsWith("mice:") && item.source_url) {
      return (
        <a
          key={item.id}
          href={item.source_url}
          target="_blank"
          rel="noreferrer"
          className="block rounded border border-border bg-card px-2.5 py-2 transition-colors hover:border-primary/50 hover:bg-accent/40"
        >
          {inner}
        </a>
      );
    }
    return (
      <Link
        key={item.id}
        to="/events/$id"
        params={{ id: item.id }}
        className="block rounded border border-border bg-card px-2.5 py-2 transition-colors hover:border-primary/50 hover:bg-accent/40"
      >
        {inner}
      </Link>
    );
  };

  return (
    <section className={cn("mt-6 space-y-4 border-t border-border pt-4", className)}>
      {sameDay.length > 0 && (
        <div>
          <h3 className="mb-2 flex items-center gap-1.5 font-mono text-[10px] uppercase text-muted-foreground">
            <CalendarDays className="size-3.5 text-primary" />
            Also that day
          </h3>
          <div className="space-y-1.5">{sameDay.map(renderItem)}</div>
        </div>
      )}
      {sameVenue.length > 0 && (
        <div>
          <h3 className="mb-2 flex items-center gap-1.5 font-mono text-[10px] uppercase text-muted-foreground">
            <MapPin className="size-3.5 text-primary" />
            Also at this venue
          </h3>
          <div className="space-y-1.5">{sameVenue.map(renderItem)}</div>
        </div>
      )}
    </section>
  );
}
