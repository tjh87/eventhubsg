import { useEffect, useMemo, useState } from "react";
import { CalendarDays } from "lucide-react";
import { cn } from "@/lib/utils";
import { eventImageCandidates } from "@/lib/event-images";
import { eventVenueCluster } from "@/lib/analytics";
import { ClusterMark, MiceMark } from "@/components/Marks";

export type EventPosterMeta = {
  title?: string | undefined;
  category?: "AI" | "Tech" | "Finance" | "Other" | undefined;
  start_time?: string | undefined;
  venue_name?: string | null | undefined;
  address?: string | null | undefined;
  is_mice?: boolean | undefined;
  compact?: boolean | undefined;
};

const POSTER_ACCENT: Record<NonNullable<EventPosterMeta["category"]>, { bar: string; text: string; bg: string }> = {
  AI: { bar: "bg-cat-ai", text: "text-cat-ai", bg: "from-cat-ai/20 via-cat-ai/5 to-transparent" },
  Tech: { bar: "bg-cat-tech", text: "text-cat-tech", bg: "from-cat-tech/20 via-cat-tech/5 to-transparent" },
  Finance: { bar: "bg-cat-finance", text: "text-cat-finance", bg: "from-cat-finance/20 via-cat-finance/5 to-transparent" },
  Other: { bar: "bg-primary", text: "text-primary", bg: "from-primary/15 via-primary/5 to-transparent" },
};

function posterDateParts(iso?: string) {
  if (!iso) return null;
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return null;
  const d = new Date(ms);
  return {
    weekday: d.toLocaleDateString("en-SG", { timeZone: "Asia/Singapore", weekday: "short" }).toUpperCase(),
    day: d.toLocaleDateString("en-SG", { timeZone: "Asia/Singapore", day: "2-digit" }),
    month: d.toLocaleDateString("en-SG", { timeZone: "Asia/Singapore", month: "short" }).toUpperCase(),
  };
}

function EventPosterFallback({ poster, alt }: { poster: EventPosterMeta; alt?: string }) {
  const cat = poster.category ?? "Other";
  const accent = POSTER_ACCENT[cat];
  const date = posterDateParts(poster.start_time);
  const cluster = eventVenueCluster({ venue_name: poster.venue_name ?? null, address: poster.address ?? null });
  const label = alt || poster.title || "Event cover";
  if (poster.compact) {
    return (
      <div
        role="img"
        aria-label={label}
        className={cn("absolute inset-0 flex flex-col justify-between overflow-hidden bg-gradient-to-br bg-card bg-gridlines p-1.5", accent.bg)}
      >
        <div className={cn("absolute inset-y-0 left-0 w-1", accent.bar)} aria-hidden="true" />
        <div className="flex items-center justify-between gap-1 pl-1 font-mono text-[8px] font-semibold uppercase tracking-wider">
          <span className={accent.text}>{poster.is_mice ? "MICE" : cat}</span>
          {poster.is_mice ? <MiceMark className={cn("size-2.5", accent.text)} /> : cluster ? <ClusterMark id={cluster} className={cn("size-2.5", accent.text)} /> : null}
        </div>
        {date ? (
          <div className="pl-1 font-mono leading-none">
            <div className="text-[13px] font-bold tracking-tight text-foreground">{date.day}</div>
            <div className="text-[8px] uppercase text-muted-foreground">{date.month}</div>
          </div>
        ) : (
          <CalendarDays className={cn("ml-1 size-3.5", accent.text)} aria-hidden="true" />
        )}
      </div>
    );
  }
  return (
    <div
      role="img"
      aria-label={label}
      className={cn("absolute inset-0 flex flex-col justify-between overflow-hidden bg-gradient-to-br bg-card bg-gridlines p-4 sm:p-5", accent.bg)}
    >
      <div className={cn("absolute inset-y-0 left-0 w-1.5", accent.bar)} aria-hidden="true" />
      <div className="flex items-start justify-between gap-3 pl-2">
        <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.16em]">
          {poster.is_mice && <MiceMark className={cn("size-3.5", accent.text)} />}
          <span className={accent.text}>{poster.is_mice ? `MICE · ${cat}` : cat}</span>
        </div>
        {cluster && <ClusterMark id={cluster} className={cn("size-5 opacity-75", accent.text)} />}
      </div>
      <div className="flex items-end justify-between gap-4 pl-2">
        <div className="min-w-0 flex-1">
          {poster.title && (
            <div className="line-clamp-2 text-lg font-semibold leading-tight tracking-tight text-foreground sm:text-xl">
              {poster.title}
            </div>
          )}
          {poster.venue_name && (
            <div className="mt-1 truncate font-mono text-[10px] uppercase tracking-wide text-muted-foreground">
              {poster.venue_name}
            </div>
          )}
        </div>
        {date && (
          <div className="shrink-0 border-l border-border pl-3 text-right font-mono leading-none">
            <div className={cn("text-[10px] font-semibold tracking-widest", accent.text)}>{date.weekday}</div>
            <div className="mt-0.5 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">{date.day}</div>
            <div className="mt-0.5 text-[10px] uppercase tracking-widest text-muted-foreground">{date.month}</div>
          </div>
        )}
      </div>
    </div>
  );
}

export function EventImage(props: {
  src: string | null;
  alt?: string;
  className?: string;
  loading?: "lazy" | "eager";
  poster?: EventPosterMeta;
}) {
  return <ImageAttempt key={props.src} {...props} />;
}

function ImageAttempt({ src, alt = "", className, loading = "lazy", poster }: {
  src: string | null; alt?: string; className?: string; loading?: "lazy" | "eager"; poster?: EventPosterMeta;
}) {
  const candidates = useMemo(() => eventImageCandidates(src), [src]);
  const [index, setIndex] = useState(0);
  const [retry, setRetry] = useState(0);
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    if (!failed) return;
    const timer = setTimeout(() => {
      if (retry === 0) setRetry(1);
      else { setIndex((value) => value + 1); setRetry(0); }
      setFailed(false);
    }, 800);
    return () => clearTimeout(timer);
  }, [failed, retry]);
  const candidate = candidates[index];
  return <div className={cn("relative overflow-hidden bg-secondary", className)}>
    {!loaded && (
      poster ? (
        <EventPosterFallback poster={poster} alt={alt} />
      ) : (
        <div className="absolute inset-0 grid place-items-center text-muted-foreground" role={alt ? "img" : undefined} aria-label={alt ? `Image unavailable: ${alt}` : undefined}>
          <CalendarDays className="size-5" aria-hidden="true" />
        </div>
      )
    )}
    {candidate && !failed && <img key={`${index}-${retry}`} src={candidate} alt={alt} loading={loading} decoding="async" referrerPolicy="no-referrer"
      onLoad={() => setLoaded(true)} onError={() => { setLoaded(false); setFailed(true); }}
      className={cn("absolute inset-0 h-full w-full object-cover", !loaded && "opacity-0")} />}
  </div>;
}