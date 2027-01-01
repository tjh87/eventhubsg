import { structuredEvents, venuePage, detailFields } from "./structured-events.server";
import { publicUrl } from "./monitor.server";
import { singaporeDayKey } from "./event-today";
import type { MiceEvent } from "./mice";

type Card = Pick<MiceEvent, "source_url" | "start_time" | "date_only">;
const hrefs = (html: string, base: string) => {
  const urls = new Set<string>();
  for (const match of html.matchAll(/<a\b[^>]*?\bhref=["']([^"']+)["']/gi)) {
    try {
      const href = publicUrl(new URL(match[1]!.replace(/&amp;/g, "&"), base).href);
      if (href && new URL(href).origin === new URL(base).origin) urls.add(href);
    } catch {
      continue;
    }
  }
  return [...urls].sort();
};
// Use a stamp only if the static page contains the events that were actually extracted.
// JS shells, incomplete dates, additional pages and unrecognised markup keep the existing path.
export function venueStamp(html: string, base: string, events: Card[]) {
  if (
    !events.length ||
    !/<\/html>/i.test(html) ||
    /load more|show more|rel=["']next|aria-label=["']next/i.test(html)
  )
    return;
  const data = structuredEvents(html);
  if (!data.length || data.length >= 300) return;
  for (const row of events) {
    const stamp = data.find(
      (x) =>
        publicUrl(x["url"]) === publicUrl(row.source_url) &&
        (row.date_only
          ? String(x["startDate"]).slice(0, 10) === singaporeDayKey(Date.parse(row.start_time))
          : Date.parse(String(x["startDate"])) === Date.parse(row.start_time)),
    );
    if (!stamp) return;
  }
  const main = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)?.[1] ?? html;
  const text = main
    .replace(/<(style|script|nav|footer|aside)\b[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\b\d{1,3}\s*(?:seconds?|minutes?|hours?)\s+(?:left|remaining)\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  return ["venue-v1", base, data, hrefs(html, base), text];
}

// Follow only numbered Suntec pages on the configured host. Ambiguous navigation keeps Interact.
export async function suntecLinks(html: string, base: string, read = venuePage) {
  const origin = new URL(base).origin;
  const links = new Set<string>();
  let current = html;
  for (let n = 1; n <= 10; n++) {
    if (!/<\/html>/i.test(current) || /load more|show more/i.test(current)) return;
    const items = hrefs(current, base);
    const before = links.size;
    for (const url of items)
      if (/^\/events\/[^/]+/.test(new URL(url).pathname) && !/\/events\/\d+$/.test(url))
        links.add(url);
    if (links.size === before) return;
    const next = origin + "/events/" + (n + 1);
    if (!items.includes(next)) {
      if (n === 1 || /rel=["']next|aria-label=["']next|>\s*next\s*</i.test(current)) return;
      return [...links];
    }
    if (n === 10) return;
    const page = await read(next, origin);
    if (!page) return;
    current = page;
  }
  return;
}
export async function fillVenue(
  row: Omit<MiceEvent, "id" | "created_at" | "updated_at">,
  base: string,
) {
  const html = await venuePage(row.source_url, new URL(base).origin);
  if (!html) return;
  const fields = detailFields(html, row.source_url, row.start_time);
  row.image_url ??= fields.image_url ?? null;
  row.address ??= fields.address ?? null;
  row.ticket_price ??= fields.price_tier ?? null;
  if (!row.date_only) row.end_time ??= fields.end_time ?? null;
}
