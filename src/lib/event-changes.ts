/** Compare persisted values, ignoring object key order and equivalent ISO dates. */
function stableValue(value: unknown, key = ""): string {
  if (key === "start_time" || key === "end_time") {
    if (typeof value === "string" && Number.isFinite(Date.parse(value))) {
      return String(Date.parse(value));
    }
  }
  if (Array.isArray(value)) return JSON.stringify(value.map((item) => stableValue(item)).sort());
  if (value && typeof value === "object") {
    return JSON.stringify(Object.entries(value).sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => [k, stableValue(v, k)]));
  }
  return JSON.stringify(value ?? null);
}

export function hasEventChanges(current: object, candidate: object): boolean {
  const stored = current as Record<string, unknown>;
  return Object.entries(candidate).some(([key, value]) =>
    key !== "updated_at" && key !== "confidence" &&
    stableValue(stored[key], key) !== stableValue(value, key));
}

/** An identical scrape/merge is a no-op, not a freshly updated event. */
export function eventUpdate<T extends object>(current: object, candidate: T, now: string): (T & { updated_at: string }) | null {
  return hasEventChanges(current, candidate) ? { ...candidate, updated_at: now } : null;
}