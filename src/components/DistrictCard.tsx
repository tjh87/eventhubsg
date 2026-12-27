import { TrainFront, X } from "lucide-react";
import { ClusterMark } from "./Marks";
import type { VenueCluster } from "@/lib/analytics";
import type { districtSummary } from "@/lib/district";

export function DistrictCard({
  district,
  summary,
  onClose,
}: {
  district: VenueCluster;
  summary: ReturnType<typeof districtSummary>;
  onClose: () => void;
}) {
  return (
    <section
      aria-label="District details"
      aria-live="polite"
      className="absolute inset-x-3 bottom-6 z-[1000] rounded-xl border border-border bg-card p-4 text-card-foreground shadow-lg sm:left-auto sm:w-80"
    >
      <div className="flex items-center gap-2">
        <span className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <ClusterMark id={district} className="size-5" />
        </span>
        <h2 className="flex-1 text-base font-semibold">{summary.name}</h2>
        <button
          type="button"
          aria-label="Close district details"
          onClick={onClose}
          className="flex size-8 items-center justify-center rounded-full text-muted-foreground hover:bg-muted"
        >
          <X className="size-4" />
        </button>
      </div>
      <dl className="my-3 grid grid-cols-2 divide-x divide-border border-y border-border py-2">
        {[
          [summary.count, "Active events"],
          [summary.venues, "Venues"],
        ].map(([n, label]) => (
          <div key={label} className="flex flex-col-reverse items-start gap-0.5 last:pl-4">
            <dt className="font-mono text-[10px] uppercase text-muted-foreground">{label}</dt>
            <dd className="text-xl font-semibold tabular-nums">{n}</dd>
          </div>
        ))}
      </dl>
      <h3 className="mb-2 flex items-center gap-1.5 font-mono text-[10px] uppercase text-muted-foreground">
        <TrainFront className="size-3.5" />
        {summary.areaOnly ? "Area MRT stations" : "Nearest MRT stations"}
      </h3>
      <div className="flex flex-wrap gap-1.5">
        {summary.stations.map((name) => (
          <span
            key={name}
            className="rounded-md border border-border bg-muted/50 px-2 py-1 text-xs"
          >
            {name}
          </span>
        ))}
        {!summary.stations.length && (
          <span className="text-xs text-muted-foreground">No station identified</span>
        )}
      </div>
    </section>
  );
}
