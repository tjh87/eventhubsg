/** Per-source import limits leave time to record failures before an invocation is stopped. */
export const IMPORT_ATTEMPT_TIMEOUT_MS = 45_000;
export const IMPORT_RETRY_BUDGET_MS = 180_000;
export const IMPORT_RUN_STALE_MS = 240_000;

export function importAttemptTimeout(remainingMs: number): number {
  if (!Number.isFinite(remainingMs) || remainingMs <= 0) return 1;
  return Math.min(IMPORT_ATTEMPT_TIMEOUT_MS, Math.ceil(remainingMs));
}
