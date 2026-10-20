/** Keep signed source URLs intact; fallbacks use only the source's own CDN. */
export function eventImageCandidates(source: string | null): string[] {
  if (!source) return [];
  try {
    const url = new URL(source.trim().replace(/&amp;/g, "&"));
    if (url.protocol !== "https:") return [];
    const candidates = [url.href];
    if (url.hostname === "img.evbuc.com") {
      const original = new URL(decodeURIComponent(url.pathname.slice(1)));
      if (original.protocol === "https:" && original.hostname === "cdn.evbuc.com") candidates.push(original.href);
    }
    if (url.hostname === "secure.meetupstatic.com" && /\/highres_/.test(url.pathname)) {
      const smaller = new URL(url.href);
      smaller.pathname = smaller.pathname.replace("/highres_", "/600_");
      smaller.search = "";
      candidates.push(smaller.href);
    }
    return [...new Set(candidates)];
  } catch {
    return [];
  }
}