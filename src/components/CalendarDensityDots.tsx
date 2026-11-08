import { cn } from "@/lib/utils";

const DOT = {
  AI: "bg-cat-ai",
  Tech: "bg-cat-tech",
  Finance: "bg-cat-finance",
  Other: "bg-muted-foreground",
} as const;

type DotEvent = { category: keyof typeof DOT | null };

const summaryOf = (events: readonly DotEvent[]) =>
  Object.keys(DOT)
    .flatMap((category) => {
      const count = events.filter((event) => (event.category ?? "Other") === category).length;
      return count ? [`${count} ${category}`] : [];
    })
    .join(" · ");

/** One dot per listing, with a compact overflow count on busy dates. */
export function CalendarDensityDots({ events, secondary = [] }: { events: readonly DotEvent[]; secondary?: readonly DotEvent[] }) {
  const dots = [
    ...events.map((event) => ({ category: event.category ?? "Other", other: false })),
    ...secondary.map((event) => ({ category: event.category ?? "Other", other: true })),
  ];
  const here = summaryOf(events);
  const elsewhere = summaryOf(secondary);
  const label = [here, elsewhere && `${elsewhere} elsewhere`].filter(Boolean).join(" · ") || "No events";
  const overflow = dots.length - 5;
  return (
    <span role="img" aria-label={label} title={label} className="flex h-2.5 shrink-0 items-center justify-center gap-0.5">
      {dots.slice(0, 5).map((dot, index) => (
        <span key={`${dot.category}-${index}`} className={cn("shrink-0 rounded-full ring-1 ring-background/70", DOT[dot.category], dot.other ? "size-0.5 opacity-60" : "size-1")} />
      ))}
      {overflow > 0 && <span aria-hidden="true" className="font-mono text-[7px] leading-none">+{overflow}</span>}
    </span>
  );
}
