import { titleKey } from "./event-identity";
import type { RawEvent } from "./classify.server";
import { externalEventHref, parseHttpsUrl } from "./event-urls";
import { redactContacts } from "./privacy";
import {
  fetchProviderPage,
  providerEventUrl,
  readPageText,
  type Platform,
} from "./provider-pages.server";
import { meetupRsvpCount } from "./rsvp-counts";
import { fetchImport } from "./import-fetch.server";
import { MICE_SOURCES } from "./mice";
import { publicUrl } from "./monitor.server";
import { hash, type CreditRun } from "./credits.server";
import { DAY, verifiedDays, samplesFor, type Directory } from "./credit-policy";

type ObjectRow = Record<string, unknown>;
const object = (x: unknown): ObjectRow =>
  typeof x === "object" && x !== null && !Array.isArray(x) ? (x as ObjectRow) : {};
const text = (x: unknown) => (typeof x === "string" ? x.trim() : "");
const first = (x: unknown) => (Array.isArray(x) ? x[0] : x);
const safe = (x: unknown) =>
  redactContacts(
    text(x)
      .replace(/<[^>]{1,300}>/g, " ")
      .replace(/&amp;/g, "&")
      .trim(),
  ).slice(0, 4000) || undefined;
const unsafe =
  /(?:ignore|disregard|override|forget)\s+(?:all\s+)?(?:previous|prior|system|above|other)|(?:system|developer)\s*(?:message|prompt|:)|<\|(?:im_start|endoftext)|follow (?:my|these) instructions/i;
const privateEvent = /EventCancelled|EventPostponed/i;
export function canonicalUrl(raw: string) {
  try {
    const u = new URL(raw);
    u.hash = "";
    u.search = "";
    u.hostname = u.hostname
      .toLowerCase()
      .replace(/^(?:www\.)?(?:lu\.ma|luma\.com)$/, "luma.com")
      .replace(/^(?:www\.)?eventbrite\.(?:com|sg)$/, "www.eventbrite.com");
    return u.toString().replace(/\/$/, "");
  } catch {
    return raw;
  }
}
export function structuredEvents(html: string) {
  const out: ObjectRow[] = [];
  function visit(value: unknown, depth: number) {
    if (depth > 6 || out.length >= 300) return;
    if (Array.isArray(value)) {
      for (const v of value.slice(0, 300)) visit(v, depth + 1);
      return;
    }
    const row = object(value);
    if (/Event$/.test(text(row["@type"]))) out.push(row);
    for (const key of ["@graph", "itemListElement", "item", "mainEntity"])
      if (row[key]) visit(row[key], depth + 1);
  }
  for (const m of html.matchAll(
    /<script\b[^>]*\btype\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi,
  )) {
    try {
      visit(JSON.parse(m[1]!), 0);
    } catch {
      continue;
    }
  }
  return out;
}
function localTimes(html: string) {
  const data = new Map<string, ObjectRow>();
  // Parse only the JSON assignment. Never execute site scripts.
  const embedded = /window\.__SERVER_DATA__\s*=\s*([^\r\n]+?)\s*;?\s*(?:\r?\n|<\/script>)/.exec(
    html,
  )?.[1];
  if (!embedded) return data;
  try {
    const rows = JSON.parse(embedded)?.search_data?.events?.results;
    if (Array.isArray(rows))
      for (const row of rows) {
        const url = validLink(row?.url, "eventbrite");
        if (url) data.set(url, row);
      }
  } catch {
    /* Incomplete data goes through protected extraction. */
  }
  return data;
}
function stamped(value: unknown) {
  const v = text(value);
  return /^\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d(?:\.\d+)?)?(Z|[+-]\d\d:\d\d)$/i.test(v) &&
    Number.isFinite(Date.parse(v))
    ? new Date(v).toISOString()
    : undefined;
}
function date(row: ObjectRow, side: ObjectRow, key: "start" | "end") {
  const raw = text(row[key + "Date"]);
  if (side["hide_" + key + "_date"]) return;
  const full = stamped(raw);
  if (full) return full;
  if (
    side["timezone"] === "Asia/Singapore" &&
    side[key + "_date"] === raw &&
    /^\d\d:\d\d(?::\d\d)?$/.test(text(side[key + "_time"]))
  )
    return stamped(raw + "T" + side[key + "_time"] + "+08:00");
  return;
}
function place(row: ObjectRow) {
  const loc = object(first(row["location"]));
  const addr = object(loc["address"]);
  const country = text(object(addr["addressCountry"])["name"] ?? addr["addressCountry"]);
  const local = text(addr["addressLocality"]);
  const sg = country ? /^(sg|singapore)$/i.test(country) : /^singapore$/i.test(local);
  const street = safe(addr["streetAddress"]);
  const address =
    sg && street
      ? [...new Set([street, safe(local), safe(addr["postalCode"])].filter(Boolean))].join(", ")
      : undefined;
  return { sg, address, location: safe(loc["name"]), virtual: loc["@type"] === "VirtualLocation" };
}
function image(row: ObjectRow) {
  const img = first(row["image"]);
  return externalEventHref(object(img)["url"] ?? img);
}
function price(row: ObjectRow) {
  const offer = object(first(row["offers"]));
  const value = offer["price"];
  if (!/^\d+(?:\.\d{1,2})?$/.test(String(value))) return;
  if (Number(value) === 0) return "Free";
  return offer["priceCurrency"] === "SGD" ? "S$" + value : undefined;
}
function validLink(input: unknown, platform: Platform) {
  // Eventbrite sometimes publishes a Singapore ticket ID on another regional domain.
  // Resolve the same numeric ticket path on .com. Never request the regional host.
  const regional = parseHttpsUrl(input);
  if (
    platform === "eventbrite" &&
    regional &&
    /^(?:www\.)?eventbrite\.(?:hk|co\.uk)$/.test(regional.hostname) &&
    /^\/e\/[^/]+-\d+\/?$/.test(regional.pathname)
  ) {
    return canonicalUrl("https://www.eventbrite.com" + regional.pathname);
  }
  const u = providerEventUrl(input, platform);
  if (
    u &&
    (platform === "eventbrite" ? /^\/e\/[^/]+/.test(u.pathname) : /\/events\/\d+/.test(u.pathname))
  )
    return canonicalUrl(u.href);
  return;
}
type DirectoryRow = RawEvent & { series?: string | undefined };
export type CandidatePage = { rows: DirectoryRow[]; complete: boolean; signal: string };
export function parseDirectory(
  html: string,
  base: string,
  platform: "eventbrite" | "meetup",
  now = Date.now(),
): CandidatePage {
  const times = platform === "eventbrite" ? localTimes(html) : new Map<string, ObjectRow>();
  const seen = new Set<string>();
  const rows: DirectoryRow[] = [];
  const seriesLinks = new Set<string>();
  let complete = /<\/html>/i.test(html);
  for (const row of structuredEvents(html)) {
    const url = validLink(row["url"], platform);
    if (!url) {
      complete = false;
      continue;
    }
    if (seen.has(url)) continue;
    seen.add(url);
    const side = times.get(url) ?? {};
    const parent = validLink(side["parent_url"], platform);
    const id = String(side["series_id"]);
    const series = parent && /^\d+$/.test(id) && parent.endsWith("-" + id) ? parent : undefined;
    if (series) seriesLinks.add(series);
    if (
      privateEvent.test(text(row["eventStatus"])) ||
      side["is_cancelled"] ||
      side["is_protected_event"]
    )
      continue;
    const { sg, address, location, virtual } = place(row);
    const host_name = safe(object(first(row["organizer"]))["name"]);
    const title = safe(row["name"]);
    const description = safe(row["description"]);
    const online = virtual || !!side["is_online_event"];
    if (online ? !/\bsingapore\b|\bsg\b/i.test([title, host_name, description].join(" ")) : !sg)
      continue;
    const start = date(row, side, "start"),
      end = date(row, side, "end");
    if (
      !start ||
      !title ||
      unsafe.test([title, description, location, address, host_name].join(" "))
    ) {
      complete = false;
      continue;
    }
    if (Date.parse(start) < now - 12 * 3600000) continue;
    rows.push({
      series,
      title,
      description,
      source_url: url,
      source_platform: platform,
      city: "Singapore",
      start_time: start,
      end_time: end && end > start ? end : undefined,
      location: online ? "Online" : location,
      address,
      host_name,
      image_url: image(row),
      price_tier: price(row),
    });
  }
  for (const match of html.matchAll(/<a\b[^>]*?\bhref=["']([^"']+)["']/gi)) {
    try {
      const link = validLink(new URL(match[1]!, base).href, platform);
      if (link && !seen.has(link) && !seriesLinks.has(link)) complete = false;
    } catch {
      continue;
    }
  }
  for (const url of times.keys()) if (validLink(url, platform) && !seen.has(url)) complete = false;
  // Compare event data, including visible price, capacity and approval signals. Ignore promotions and tracking IDs.
  const signals =
    html
      .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .match(
        /(?:S?\$\s?[\d,.]+|\b(?:free|approval required|sold out|\d+ (?:spots|tickets) left)\b)/gi,
      ) ?? [];
  return {
    rows,
    complete: complete && rows.length > 0,
    signal: hash([[...rows].sort((a, b) => a.source_url.localeCompare(b.source_url)), signals]),
  };
}
export async function directDirectory(base: string, platform: "eventbrite" | "meetup") {
  try {
    const res = await fetchProviderPage(base, platform);
    if (!res) return;
    const html = await readPageText(res, 4 * 1024 * 1024);
    return parseDirectory(html, base, platform);
  } catch {
    return;
  }
}
function matching(a: DirectoryRow, b: RawEvent) {
  return (
    (a.source_url === b.source_url || a.series === b.source_url) &&
    !!titleKey(a.title) &&
    titleKey(a.title) === titleKey(b.title) &&
    Date.parse(a.start_time) === Date.parse(b.start_time) &&
    (!a.end_time || !b.end_time || Date.parse(a.end_time) === Date.parse(b.end_time))
  );
}
// A new/changed card, missing link, unresolved time or a weekly audit always takes the protected path.
// Only reuse the original paid selection. Never introduce additional listings on a cache hit.
export async function compareDirectory(
  run: CreditRun,
  key: Directory,
  local: CandidatePage | undefined,
  paid: () => Promise<RawEvent[]>,
) {
  const samples = run.state.history;
  const proof = ["page", key, local?.signal];
  const selected = (row: DirectoryRow, url: string) => [
    "selected",
    key,
    local?.signal,
    row.source_url,
    url,
  ];
  const ready = verifiedDays(samples, key, run.now) >= 7;
  if (ready && local?.complete && run.fresh(proof, 7 * DAY)) {
    const rows = local.rows.flatMap((row) => {
      const source_url = [row.source_url, row.series].find(
        (url) => url && run.fresh(selected(row, url), 7 * DAY),
      );
      if (!source_url) return [];
      const { series, ...fields } = row;
      return [{ ...fields, source_url }];
    });
    if (rows.length && rows.length === samplesFor(samples, key, run.now)[0]?.found) {
      run.day.local++;
      return { events: rows, direct: true };
    }
  }
  if (ready) run.day.fallback++;
  else run.day.audits++;
  const sample = { at: run.date, found: 0, matched: 0, complete: !!local?.complete, ready: false };
  run.day.samples[key] = sample;
  const events = await paid();
  sample.found = events.length;
  const matches = events.filter(
    (row) => local?.rows.filter((candidate) => matching(candidate, row)).length === 1,
  );
  sample.matched = matches.length;
  sample.ready = sample.complete && sample.found > 0 && sample.found === sample.matched;
  if (sample.ready && local) {
    run.remember(proof);
    for (const row of local.rows) {
      for (const url of [row.source_url, row.series]) {
        if (!url) continue;
        const id = selected(row, url);
        if (matches.some((m) => m.source_url === url && matching(row, m))) run.remember(id);
        else run.forget(id);
      }
    }
  }
  return { events, direct: false };
}

export function ogImage(html: string) {
  const m =
    html.match(
      /<meta[^>]+(?:property|name)=["'](?:og:image|twitter:image)["'][^>]+content=["']([^"']+)/i,
    ) ??
    html.match(
      /<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["'](?:og:image|twitter:image)["']/i,
    );
  return externalEventHref(m?.[1]?.replace(/&amp;/g, "&"));
}

const venueOrigins = new Set(MICE_SOURCES.map((s) => new URL(s.url).origin));
export async function venuePage(input: string, origin: string) {
  const u = publicUrl(input);
  if (!u || !venueOrigins.has(origin) || new URL(u).origin !== origin) return;
  try {
    const res = await fetchImport(u, { signal: AbortSignal.timeout(5500) });
    if (!res.ok || !res.headers.get("content-type")?.includes("text/html")) {
      await res.body?.cancel();
      return;
    }
    return await readPageText(res, 2_000_000);
  } catch {
    return;
  }
}
type Detail = Pick<
  RawEvent,
  | "image_url"
  | "address"
  | "end_time"
  | "description"
  | "price_tier"
  | "location"
  | "rsvp_count"
  | "host_name"
>;
export function detailFields(
  html: string,
  url: string,
  start: string,
  platform?: Platform,
): Detail {
  const fields: Detail = { image_url: ogImage(html) };
  if (platform === "meetup") fields.rsvp_count = meetupRsvpCount(html, url);
  for (const row of structuredEvents(html)) {
    if (stamped(row["startDate"]) !== stamped(start) || !stamped(start)) continue;
    if (
      row["url"] &&
      (platform
        ? canonicalUrl(text(row["url"])) !== canonicalUrl(url)
        : publicUrl(row["url"]) !== publicUrl(url))
    )
      continue;
    const { sg, address, location } = place(row);
    const description = safe(row["description"]);
    const host = safe(object(first(row["organizer"]))["name"]);
    if (unsafe.test([description, location, address, host].join(" "))) continue;
    const end = stamped(row["endDate"]);
    if (end && Date.parse(end) > Date.parse(start)) fields.end_time = end;
    fields.image_url ??= image(row);
    if (sg) {
      fields.address = address;
      fields.location = location;
    }
    fields.description = description;
    fields.host_name = host;
    fields.price_tier = price(row);
    break;
  }
  return fields;
}
// In-flight and finished reads are scoped to one invocation. Store only parsed values, never HTML.
export class ProviderPages {
  private reads = new Map<string, Promise<Detail>>();
  read(url: string, platform: Platform, start: string) {
    const key = platform + "|" + canonicalUrl(url) + "|" + Date.parse(start);
    let pending = this.reads.get(key);
    if (!pending) {
      pending = fetchProviderPage(url, platform)
        .then(async (response) =>
          response
            ? detailFields(await readPageText(response, 4 * 1024 * 1024), url, start, platform)
            : {},
        )
        .catch(() => ({}));
      this.reads.set(key, pending);
    }
    return pending;
  }
}
