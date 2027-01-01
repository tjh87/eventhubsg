import { MICE_SOURCES } from "./mice";
import { importFailureReason } from "./import-failure";
import { IMPORT_RUN_STALE_MS } from "./import-budget";

export type SourceRun = {
  source_url: string;
  started_at: string;
  finished_at: string | null;
  status: string;
  found: number;
  kept: number;
  merged: number;
  error: string | null;
};

export function sourceHealth(runs: SourceRun[], now: number) {
  const suntec = MICE_SOURCES.find((s) => s.id === "suntec-1")!;
  const ordered = [...runs].sort((a, b) => Date.parse(b.started_at) - Date.parse(a.started_at));
  const state = (r: SourceRun) =>
    r.status === "running" && Date.parse(r.started_at) < now - IMPORT_RUN_STALE_MS
      ? "timed out"
      : r.status;
  return MICE_SOURCES.map((source) => {
    const page2 = source.id === "suntec-2";
    // Legacy page 2 had independent runs. New checks use one shared pagination session.
    const history = ordered.filter(
      (r) =>
        r.source_url === source.url ||
        (page2 &&
          r.source_url === suntec.url &&
          Date.parse(r.started_at) >= Date.parse("2026-12-27T09:44:00Z")),
    );
    const latest = history[0];
    const status = latest ? state(latest) : "idle";
    const attempts = history.filter((r) => ["ok", "error", "timed out"].includes(state(r)));
    const successes = attempts.filter((r) => r.status === "ok");
    const durations = attempts
      .flatMap((r) => {
        const ms = r.finished_at ? Date.parse(r.finished_at) - Date.parse(r.started_at) : NaN;
        // Older abandoned jobs were marked failed days after the worker stopped.
        // The cleanup timestamp is not a measured scrape duration.
        if (r.status !== "ok" && ms > IMPORT_RUN_STALE_MS) return [];
        return Number.isFinite(ms) && ms >= 0 ? [ms] : [];
      })
      .sort((a, b) => a - b);
    const shared = page2 && !!latest && latest.source_url !== source.url;
    const error =
      status === "timed out"
        ? importFailureReason("timed out")
        : status === "error"
          ? importFailureReason(latest?.error)
          : null;
    const reason =
      error ??
      (status === "skipped"
        ? latest?.error === "no-queued-change"
          ? "No change queued"
          : latest?.error === "unchanged-listings"
            ? "No listing changes"
            : "Skipped by scheduler"
        : status === "queued"
          ? "Waiting for scheduler"
          : status === "running"
            ? "In progress"
            : status === "idle"
              ? "No recent runs"
              : latest && latest.found > latest.kept
                ? latest.found - latest.kept + " writes skipped"
                : latest?.found === 0
                  ? "No qualifying listings"
                  : null);
    return {
      ...source,
      shared,
      status,
      error,
      reason,
      finished_at: latest?.finished_at ?? null,
      found: latest?.found ?? 0,
      kept: latest?.kept ?? 0,
      merged: latest?.merged ?? 0,
      total: attempts.length,
      successes: successes.length,
      rate: attempts.length ? successes.length / attempts.length : null,
      avg: durations.length ? durations.reduce((a, b) => a + b, 0) / durations.length : null,
      p95: durations[Math.ceil(durations.length * 0.95) - 1] ?? null,
      lastOk: successes[0]?.finished_at ?? null,
    };
  });
}
export type SourceHealth = ReturnType<typeof sourceHealth>[number];
