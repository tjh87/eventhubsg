import { titleKey } from "./event-identity";

/** Normalise text for search: lowercase, strip accents and punctuation (A*STAR → astar). */
export function searchNorm(s: string): string {
  return titleKey(s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[*'’.]/g, ""));
}
/** Every word of the query must appear somewhere across the fields, in any order. */
export function matchesSearch(query: string, fields: (string | null | undefined)[]): boolean {
  const words = searchNorm(query).split(" ").filter(Boolean);
  if (!words.length) return true;
  const hay = ` ${searchNorm(fields.filter(Boolean).join(" "))} `;
  return words.every((w) => hay.includes(w));
}
