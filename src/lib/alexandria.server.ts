import { fire, cleanText } from "./firecrawl.server";
import { parseHttpsUrl, externalEventHref } from "./event-urls";
import { providerEventUrl } from "./provider-pages.server";
import { exactRsvpCount } from "./rsvp-counts";
import { normalizeMiceEvents, isMiceTitle } from "./mice";
import type { RawEvent } from "./classify.server";

export async function alexandria(provider: string, capability: string, options: object) {
  const response = await fire("scrape", { alexandria: { provider, capability, options } }, 9000);
  const result = response.data?.alexandria?.[0];
  if (
    !result?.data ||
    result.error ||
    result.upstreamStatus >= 400 ||
    result.provider !== provider ||
    result.capability !== capability
  )
    throw Error("Alexandria provider unavailable: " + provider);
  return result.data;
}

export const SINGAPORE_PLACE = "discplace-mUbtdfNjfWaLQ72";
const text = (v: unknown) => (typeof v === "string" ? cleanText(v.trim()) || undefined : undefined);
const timestamp = (v: unknown) =>
  typeof v === "string" &&
  /^\d{4}-\d\d-\d\dT.*(?:Z|[+-]\d\d:\d\d)$/.test(v) &&
  Number.isFinite(Date.parse(v))
    ? v
    : undefined;

export function lumaRows(items: unknown): RawEvent[] {
  if (!Array.isArray(items)) return [];
  const rows = new Map<string, RawEvent>();
  for (const item of items.slice(0, 50)) {
    const geo = item?.location;
    const url = providerEventUrl(item?.url, "luma");
    const title = text(item?.name),
      start = timestamp(item?.start_at),
      end = timestamp(item?.end_at);
    if (
      !url ||
      !/^\/[\w-]+\/?$/.test(url.pathname) ||
      !title ||
      !start ||
      item.visibility !== "public" ||
      geo?.country_code !== "SG" ||
      geo.location_type !== "offline"
    )
      continue;
    const source_url = "https://luma.com" + url.pathname.replace(/\/$/, "");
    rows.set(source_url, {
      title,
      source_url,
      city: "Singapore",
      source_platform: "luma",
      start_time: start,
      end_time: end && Date.parse(end) > Date.parse(start) ? end : undefined,
      location: text(geo.address),
      address: text(geo.full_address),
      image_url: externalEventHref(item.cover_url),
      host_name:
        text(item.hosts?.[0]?.name) ??
        (item.calendar_name !== "Personal" ? text(item.calendar_name) : undefined),
      rsvp_count: exactRsvpCount(item.guest_count),
      price_tier: item.is_free === true ? "Free" : undefined,
      is_approval_required: item.require_approval === true,
    });
  }
  return [...rows.values()];
}

export async function discoverLuma() {
  const data = await alexandria("luma-com", "events/discover_events", {
    place_api_id: SINGAPORE_PLACE,
    limit: 50,
  });
  return lumaRows(data.items);
}

const directory = "https://allevents.in/singapore/business";
function eventLink(input: unknown) {
  const url = parseHttpsUrl(input);
  if (url?.hostname === "allevents.in" && /^\/singapore\/[^/]+\/\d+\/?$/i.test(url.pathname))
    return url.origin + url.pathname.replace(/\/$/, "");
  return;
}

export function allEventsRows(items: unknown, now: number) {
  if (!Array.isArray(items)) return [];
  const records = items.slice(0, 30).flatMap((item) => {
    const title = text(item?.name),
      source_url = eventLink(item?.url);
    if (
      !title ||
      !source_url ||
      !/^(sg|singapore)$/i.test(item.country) ||
      !isMiceTitle(title) ||
      /cancel|postpone/i.test(item.event_status) ||
      /online|mixed/i.test(item.attendance_mode) ||
      /\b(?:online|virtual|webinar|zoom)\b/i.test(title + " " + item.venue_name)
    )
      return [];
    const price = text(item.price);
    const end = text(item.end_date);
    // The catalog may return only calendar dates. Never infer a closing time.
    return [
      {
        title,
        source_url,
        is_mice: true,
        start_time: item.start_date,
        end_time: timestamp(end),
        venue_name: text(item.venue_name),
        address: [text(item.street_address), "Singapore"].filter(Boolean).join(", "),
        image_url: item.image,
        description: text(item.description)?.slice(0, 3500),
        ticket_price:
          price && /^\d+(\.\d+)?$/.test(price)
            ? item.currency === "SGD"
              ? "SGD " + price
              : null
            : price,
      },
    ];
  });
  return normalizeMiceEvents(records, directory, now, true);
}

export async function discoverAllEvents(known: Set<string>) {
  const data = await alexandria("allevents-in", "events-catalog/list_city_events", {
    city: "singapore",
    category: "business",
    limit: 30,
  });
  const now = Date.now();
  const rows = allEventsRows(data.items, now);
  const target = rows.find((e) => !known.has(e.source_url) && (e.date_only || !e.description));
  if (target) {
    try {
      const detail = await alexandria("allevents-in", "events-catalog/get_event", {
        url: target.source_url,
      });
      if (eventLink(detail.source_url) === target.source_url) {
        const index = rows.indexOf(target);
        const match = data.items.find(
          (r: { url: string }) => eventLink(r.url) === target.source_url,
        );
        const enriched = allEventsRows([{ ...match, ...detail, url: target.source_url }], now);
        rows.splice(index, 1, ...enriched);
      }
    } catch {
      console.warn("AllEvents detail unavailable");
    }
  }
  return rows;
}
