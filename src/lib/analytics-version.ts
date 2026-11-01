/** Newest ISO timestamp wins; ISO-8601 strings compare lexicographically. */
export function latestTimestamp(stamps: (string | null | undefined)[]): string {
  let best = "";
  for (const s of stamps) if (s && s > best) best = s;
  return best;
}
