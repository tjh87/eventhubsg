import { Activity, ArrowUpRight } from "lucide-react";
import { type SourceHealth } from "@/lib/source-health";
import { ExternalEventLink } from "./ExternalEventLink";
import { ImportCountdown } from "./ImportCountdown";
import { cn } from "@/lib/utils";

const seconds = (ms: number | null) => (ms === null ? "—" : (ms / 1000).toFixed(1) + "s");
const date = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleString("en-SG", {
        timeZone: "Asia/Singapore",
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      })
    : "—";
export function SourceHealthTable({ rows }: { rows: SourceHealth[] }) {
  const sorted = [...rows].sort(
    (a, b) => (a.rate ?? 2) - (b.rate ?? 2) || (b.p95 ?? 0) - (a.p95 ?? 0),
  );
  const failed = rows.filter((r) => r.error).length;
  return (
    <section
      className="flex max-h-[60dvh] min-h-0 flex-col gap-2 p-3 sm:px-4"
      aria-label="MICE scrape status"
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <Activity className="size-4 text-primary" />
          Source health
        </h2>
        <span className="font-mono text-[11px] text-muted-foreground">
          {rows.length} sources · 90 days
        </span>
        {failed > 0 && (
          <span className="rounded bg-destructive/10 px-2 py-0.5 text-destructive">
            {failed} need attention
          </span>
        )}
        <div className="ml-auto font-mono text-[10px] text-muted-foreground">
          Saturdays · 07:00 SGT <ImportCountdown source="mice" />
        </div>
      </div>
      <div
        tabIndex={0}
        role="region"
        aria-label="Source performance"
        className="min-h-0 overflow-auto overscroll-contain rounded-md border border-border"
      >
        <table className="w-full min-w-[735px] border-separate border-spacing-0 text-left text-xs">
          <thead className="sticky top-0 z-20 bg-muted font-mono text-[10px] uppercase text-muted-foreground">
            <tr>
              {["Source", "Success", "Avg", "p95", "Last OK · SGT", "Latest", "Skip / issue"].map(
                (h, i) => (
                  <th
                    key={h}
                    scope="col"
                    className={cn(
                      "whitespace-nowrap border-b border-border px-3 py-2 font-medium",
                      i === 0 && "sticky left-0 bg-muted",
                      i >= 2 && i <= 3 && "text-right",
                    )}
                  >
                    {h}
                  </th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {sorted.map((r) => (
              <tr
                key={r.id}
                className="group bg-background hover:bg-muted/40 [&>*]:border-b [&>*]:border-border/60 [&>*]:px-3 [&>*]:py-2 last:[&>*]:border-0"
              >
                <th
                  scope="row"
                  className="sticky left-0 z-10 w-[175px] border-r bg-card text-left font-medium"
                >
                  <ExternalEventLink
                    href={r.url}
                    className="inline-flex items-center gap-1 hover:text-primary"
                  >
                    {r.label}
                    <ArrowUpRight className="size-3 shrink-0 text-muted-foreground" />
                  </ExternalEventLink>
                  <div className="mt-0.5 text-[9px] font-normal">
                    <ImportCountdown source={r.id === "suntec-2" ? "suntec-1" : r.id} />
                  </div>
                  {r.shared && (
                    <div className="text-[10px] text-muted-foreground">Shared Suntec run</div>
                  )}
                </th>
                <td className="w-[135px] font-mono text-[11px] tabular-nums">
                  {r.rate === null ? (
                    "—"
                  ) : (
                    <>
                      <div className="flex items-center justify-between gap-2">
                        <span>{(r.rate * 100).toFixed(1)}%</span>
                        <span className="text-[10px] text-muted-foreground">
                          {r.successes}/{r.total}
                        </span>
                      </div>
                      <div className="mt-1 h-1 overflow-hidden rounded-full bg-muted">
                        <div
                          style={{ width: r.rate * 100 + "%" }}
                          className={cn(
                            "h-full rounded-full",
                            r.rate < 0.8
                              ? "bg-destructive"
                              : r.rate < 0.95
                                ? "bg-amber-500"
                                : "bg-emerald-500",
                          )}
                        />
                      </div>
                    </>
                  )}
                </td>
                <td className="text-right font-mono tabular-nums">{seconds(r.avg)}</td>
                <td className="text-right font-mono tabular-nums">{seconds(r.p95)}</td>
                <td className="whitespace-nowrap font-mono text-[11px]">{date(r.lastOk)}</td>
                <td>
                  <span
                    className={cn(
                      "whitespace-nowrap rounded px-1.5 py-0.5 font-mono text-[10px] uppercase",
                      r.error
                        ? "bg-destructive/10 text-destructive"
                        : r.status === "ok"
                          ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                          : "bg-muted text-muted-foreground",
                    )}
                  >
                    {r.status}
                  </span>
                </td>
                <td className="min-w-36 text-[11px] text-muted-foreground">
                  {r.reason ?? (r.shared ? "Included in shared run" : "—")}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-[10px] leading-4 text-muted-foreground">
        Lowest success first. Skips and queued runs don’t affect success. Times cover finished
        imports, including extraction and saving. Suntec pages now share one run.
      </p>
    </section>
  );
}
