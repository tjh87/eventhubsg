import { parseHttpsUrl } from "./event-urls";

/** Keep signed source URLs intact; fallbacks use only the source's own CDN. */
export function eventImageCandidates(source: string | null): string[] {
  const url = parseHttpsUrl(source?.replace(/&amp;/g, "&"));
  if (!url) return [];
  const candidates = [url.href];
  if (url.hostname === "img.evbuc.com") {
    try {
      const original = parseHttpsUrl(decodeURIComponent(url.pathname.slice(1)));
      if (original?.hostname === "cdn.evbuc.com") candidates.push(original.href);
    } catch {
      // A missing or unreadable fallback does not invalidate the source image.
    }
  }
  if (url.hostname === "secure.meetupstatic.com" && /\/highres_/.test(url.pathname)) {
    const smaller = new URL(url.href);
    smaller.pathname = smaller.pathname.replace("/highres_", "/600_");
    smaller.search = "";
    candidates.push(smaller.href);
  }
  return [...new Set(candidates)];
}
