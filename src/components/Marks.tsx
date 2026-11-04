import type { ReactElement } from "react";
import { cn } from "@/lib/utils";
import type { VenueCluster } from "@/lib/analytics";

/**
 * Brand marks for the app's sections and Singapore's venue districts. All draw in
 * `currentColor` so they inherit the surrounding text colour and stay crisp at pill sizes.
 */

/** Exhibition hall: pitched roof over three columns on a ground line. */
export function MiceMark({ className }: MarkProps) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={cn("size-3.5 shrink-0", className)}
    >
      <path d="M1.8 6.4 8 2.6l6.2 3.8" />
      <path d="M3.7 6.8v5.1M8 6.8v5.1M12.3 6.8v5.1" />
      <path d="M1.6 13.4h12.8" />
    </svg>
  );
}

/** Analytics: three ascending bars on a baseline. */
export function AnalyticsMark({ className }: MarkProps) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="currentColor"
      aria-hidden="true"
      className={cn("size-3.5 shrink-0", className)}
    >
      <rect x="1.5" y="9.2" width="3.1" height="4.6" rx="0.9" />
      <rect x="6.45" y="6.1" width="3.1" height="7.7" rx="0.9" />
      <rect x="11.4" y="2.6" width="3.1" height="11.2" rx="0.9" />
    </svg>
  );
}

/** Archetypes: a little attendee bust with a name badge. */
export function ArchetypesMark({ className }: MarkProps) {
  return (
    <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" className={cn("size-3.5 shrink-0", className)}>
      <circle cx="8" cy="4.6" r="3" />
      <path d="M2 14.4c0-3.2 2.7-5.4 6-5.4s6 2.2 6 5.4v.4H2z" />
      <rect x="9.3" y="10.6" width="3" height="2" rx="0.5" className="fill-background" />
    </svg>
  );
}

/* ---------- District marks: one architectural micro-mark per Singapore tech zone ---------- */

/** Downtown / CBD / Marina Bay: high-rises with a central spire. */
export function ClusterDowntownMark({ className }: MarkProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={cn("size-3.5 shrink-0", className)}>
      <path d="M8 1.7v2" />
      <path d="M6.1 3.7h3.8v9.6H6.1z" />
      <path d="M1.9 7.2h3.2v6.1H1.9z" />
      <path d="M10.9 5.9h3.2v7.4h-3.2z" />
    </svg>
  );
}

/** One-North / Buona Vista: laboratory flask. */
export function ClusterOneNorthMark({ className }: MarkProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={cn("size-3.5 shrink-0", className)}>
      <path d="M6.4 2.1h3.2" />
      <path d="M7.2 2.3v3.3L3.7 12a1.5 1.5 0 0 0 1.3 2.2h6a1.5 1.5 0 0 0 1.3-2.2L8.8 5.6V2.3" />
      <circle cx="6.9" cy="10.7" r="0.55" fill="currentColor" stroke="none" />
      <circle cx="8.8" cy="11.9" r="0.45" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** City Hall / Bugis: colonial dome over a colonnade. */
export function ClusterCityHallMark({ className }: MarkProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={cn("size-3.5 shrink-0", className)}>
      <path d="M8 2.1v1.1" />
      <path d="M4.9 6.3a3.1 3.1 0 0 1 6.2 0" />
      <path d="M3.2 6.7h9.6" />
      <path d="M4.4 8.1v4.6M8 8.1v4.6M11.6 8.1v4.6" />
      <path d="M2.4 13.4h11.2" />
    </svg>
  );
}

/** Kent Ridge / Science Park: terraced research blocks stepping up a ridge. */
export function ClusterKentRidgeMark({ className }: MarkProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={cn("size-3.5 shrink-0", className)}>
      <path d="M1.9 13.3h12.2" />
      <path d="M2.4 13.3V10.7h3.2V8.1h3.2V5.5h3.2V2.9h1.8" />
    </svg>
  );
}

/** East / Changi: barrel-vault expo hall with glazed mullions. */
export function ClusterEastMark({ className }: MarkProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={cn("size-3.5 shrink-0", className)}>
      <path d="M2.2 13.1V9.1a5.8 5.8 0 0 1 11.6 0v4" />
      <path d="M5.1 4.1v9M10.9 4.1v9" />
      <path d="M1.4 13.4h13.2" />
    </svg>
  );
}

/** Other / Unclassified: map pin. */
export function ClusterOtherMark({ className }: MarkProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={cn("size-3.5 shrink-0", className)}>
      <path d="M8 14.2C8 11.6 3.4 8.7 3.4 5.6a4.6 4.6 0 1 1 9.2 0c0 3.1-4.6 6-4.6 8.6z" />
      <circle cx="8" cy="5.6" r="1.6" />
    </svg>
  );
}

export type MarkProps = { className?: string | undefined };

/** Every district has exactly one mark; the map keeps them in sync with VENUE_CLUSTERS. */
export const CLUSTER_MARKS: Record<VenueCluster, (props: MarkProps) => ReactElement> = {
  one_north: ClusterOneNorthMark,
  downtown: ClusterDowntownMark,
  city_hall: ClusterCityHallMark,
  kent_ridge: ClusterKentRidgeMark,
  east: ClusterEastMark,
  other: ClusterOtherMark,
};

/** Draws the mark for a district; renders nothing for unknown or missing districts. */
export function ClusterMark({ id, className }: { id: VenueCluster | null | undefined; className?: string | undefined }) {
  const Mark = id ? CLUSTER_MARKS[id] : undefined;
  return Mark ? <Mark className={className} /> : null;
}
