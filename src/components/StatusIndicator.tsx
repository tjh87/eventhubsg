import { CircleCheck, CircleX, CircleAlert, CircleDashed, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Small glyph shown beside a source's scrape-status label. The mapping is a pure
 * function so the meaning of every status stays testable without rendering.
 */
export type ScrapeStatusView = {
  icon: "success" | "empty" | "running" | "failed" | "stalled" | "pending" | "unknown";
  tone: string;
  label: string;
};

/** Maps a raw import status to its glyph, colour and plain-language meaning. */
export function scrapeStatusView(status: string, found = 1): ScrapeStatusView {
  const s = (status ?? "").toLowerCase();
  if (s === "ok") {
    return found > 0
      ? { icon: "success", tone: "text-go", label: "Last import succeeded" }
      : { icon: "empty", tone: "text-warn", label: "Last import succeeded but returned no listings" };
  }
  if (s === "running") return { icon: "running", tone: "text-warn", label: "Import running now" };
  if (s === "partial") return { icon: "stalled", tone: "text-warn", label: "Completed with some skipped sources" };
  if (s === "error") return { icon: "failed", tone: "text-destructive", label: "Last import failed" };
  if (s === "timed out") return { icon: "stalled", tone: "text-warn", label: "Last import timed out" };
  if (s === "idle") return { icon: "pending", tone: "text-muted-foreground", label: "No import has run yet" };
  return { icon: "unknown", tone: "text-muted-foreground", label: "Import status temporarily unavailable" };
}

const GLYPH = {
  success: CircleCheck,
  empty: CircleDashed,
  running: Loader2,
  failed: CircleX,
  stalled: CircleAlert,
  pending: CircleDashed,
  unknown: CircleAlert,
} as const;

export function ScrapeStatusIcon({
  status,
  found = 1,
  className,
}: {
  status: string;
  found?: number;
  className?: string;
}) {
  const view = scrapeStatusView(status, found);
  const Glyph = GLYPH[view.icon];
  return (
    <span
      role="img"
      aria-label={view.label}
      title={view.label}
      className={cn("inline-flex shrink-0 items-center", view.tone, className)}
    >
      <Glyph className={cn("size-3", view.icon === "running" && "animate-spin")} />
    </span>
  );
}
