import { useEffect, useState } from "react";
import { Timer } from "lucide-react";
import { cn } from "@/lib/utils";

/** Ticking clock shared by countdowns — re-renders at most every 30s. */
export function useNow(intervalMs = 30_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

/**
 * Formats the gap to an event start as days + hours (hours + minutes inside
 * the last day). Returns null once the event has started.
 */
export function timeUntil(iso: string, now: number) {
  const ms = new Date(iso).getTime() - now;
  if (Number.isNaN(ms) || ms <= 0) return null;
  const mins = Math.floor(ms / 60_000);
  const d = Math.floor(mins / 1440);
  const h = Math.floor((mins % 1440) / 60);
  const m = mins % 60;
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

export function Countdown({
  start,
  now,
  className,
}: {
  start: string;
  now: number;
  className?: string;
}) {
  const left = timeUntil(start, now);
  if (!left) return null;
  const soon = new Date(start).getTime() - now < 24 * 3600_000;
  return (
    <span
      title="Time until this event starts"
      className={cn(
        "inline-flex items-center gap-1 rounded-sm px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase tabular-nums",
        soon
          ? "bg-primary/20 text-primary shadow-[0_0_10px_-3px_var(--primary)]"
          : "bg-accent text-accent-foreground",
        className,
      )}
    >
      <Timer className="size-3" /> in {left}
    </span>
  );
}
