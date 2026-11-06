import { cn } from "@/lib/utils";

const DOT = {
  AI: "bg-cat-ai",
  Tech: "bg-cat-tech",
  Finance: "bg-cat-finance",
  Other: "bg-muted-foreground",
} as const;

/** One dot per listing, with a compact overflow count on busy dates. */
export function CalendarDensityDots({ events }: { events: readonly { category: keyof typeof DOT | null }[] }) {
  const categories = events.map((event) => event.category ?? "Other").sort();
  const summary = Object.keys(DOT).flatMap((category) => {
    const count = categories.filter((value) => value === category).length;
    return count ? [`${count} ${category}`] : [];
  }).join(" · ");
  return (
    <span role="img" aria-label={summary || "No events"} title={summary || undefined} className="flex h-2.5 shrink-0 items-center justify-center gap-0.5">
      {categories.slice(0, 5).map((category, index) => (
        <span key={`${category}-${index}`} className={cn("size-1 shrink-0 rounded-full ring-1 ring-background/70", DOT[category])} />
      ))}
      {categories.length > 5 && <span aria-hidden="true" className="font-mono text-[7px] leading-none">+{categories.length - 5}</span>}
    </span>
  );
}