import type { CreditRun } from "./credits.server";
import { fire, cleanText } from "./firecrawl.server";
import { externalEventHref } from "./event-urls";
import { providerEventUrl } from "./provider-pages.server";
import { exactRsvpCount } from "./rsvp-counts";
import type { RawEvent } from "./classify.server";

export async function alexandria(
  provider: string,
  capability: string,
  options: object,
  run?: CreditRun,
) {
  const fallbackCost = 10;
  const account = provider === "luma-com" ? "luma" : "context";
  if (run && account === "context" && !run.optional(account, fallbackCost))
    throw Error("Credit allowance reserved");
  const response = await fire(
    "scrape",
    { alexandria: { provider, capability, options } },
    9000,
    "POST",
    run ? { run, account, cost: fallbackCost } : undefined,
  );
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

export async function discoverLuma(run?: CreditRun) {
  const data = await alexandria(
    "luma-com",
    "events/discover_events",
    {
      place_api_id: SINGAPORE_PLACE,
      limit: 50,
    },
    run,
  );
  return lumaRows(data.items);
}
