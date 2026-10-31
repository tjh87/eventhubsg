import { cn } from "@/lib/utils";

/**
 * Brand marks for the two sections of the app. Both draw in `currentColor` so
 * they inherit the surrounding pill's text colour and stay crisp at pill sizes.
 */

/** Exhibition hall: pitched roof over three columns on a ground line. */
export function MiceMark({ className }: { className?: string }) {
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
export function AnalyticsMark({ className }: { className?: string }) {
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
export function ArchetypesMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" className={cn("size-3.5 shrink-0", className)}>
      <circle cx="8" cy="4.6" r="3" />
      <path d="M2 14.4c0-3.2 2.7-5.4 6-5.4s6 2.2 6 5.4v.4H2z" />
      <rect x="9.3" y="10.6" width="3" height="2" rx="0.5" className="fill-background" />
    </svg>
  );
}
