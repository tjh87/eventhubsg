import { singaporeDayKey } from "./event-today";

/** Keep letters, their combining marks and numbers in every writing system. */
export function titleKey(value: string): string {
  const key = value
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
    .trim();
  return /[\p{L}\p{N}]/u.test(key) ? key : "";
}

/** The sponsor, acronym and fuzzy matching rules were built for Latin titles. */
export function canUseTitleAliases(key: string) {
  return !!key && !/[^\p{Script=Latin}\p{N}\p{M} ]/u.test(key);
}

export function normalizeTitle(title: string): string {
  const original = titleKey(title);
  if (!canUseTitleAliases(original)) return original;
  const stripped = title.replace(/^\s*\[[^\]]*\]\s*/, "").replace(/^[\w\s]{2,20}:\s+/, "");
  return titleKey(stripped) || original;
}

function bigrams(s: string) {
  const counts = new Map<string, number>();
  for (let i = 0; i < s.length - 1; i++) {
    const pair = s.slice(i, i + 2);
    counts.set(pair, (counts.get(pair) ?? 0) + 1);
  }
  return counts;
}

export function similarity(a: string, b: string) {
  if (!a || !b) return 0;
  if (a === b) return 1;
  if (a.length < 2 || b.length < 2) return 0;
  const right = bigrams(b);
  let hits = 0;
  for (const [pair, count] of bigrams(a)) hits += Math.min(count, right.get(pair) ?? 0);
  return (2 * hits) / (a.length + b.length - 2);
}

type Listing = { title: string; normalized_title: string; start_time: string };
export function listingIdentity(row: Listing) {
  const start = Date.parse(row.start_time);
  const original = normalizeTitle(row.title);
  const allowAliases = canUseTitleAliases(original);
  // A legacy key may be empty, or the AI may have translated away the distinguishing text.
  const alias = allowAliases ? normalizeTitle(row.normalized_title) : "";
  const normalized = canUseTitleAliases(alias) ? alias : original;
  return {
    start,
    day: Number.isFinite(start) ? singaporeDayKey(start) : "",
    normalized,
    keys: normalized === original ? [original] : [original, normalized],
    allowAliases,
  };
}

type Identity = ReturnType<typeof listingIdentity>;
const WINDOW = 90 * 60_000;

/** Shared by import and the post-import merge. URL identity is checked separately. */
export function sameListing(a: Identity, b: Identity) {
  if (!a.normalized || !b.normalized || !a.day || !b.day) return false;
  const sameDay = a.day === b.day;
  if (!a.allowAliases || !b.allowAliases) return sameDay && a.normalized === b.normalized;
  const close = Math.abs(a.start - b.start) <= WINDOW;
  if (!sameDay && !close) return false;
  return a.keys.some((x) =>
    b.keys.some((y) => (sameDay && x === y) || (close && similarity(x, y) > 0.82)),
  );
}
