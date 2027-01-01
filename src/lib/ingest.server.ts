import { listingIdentity, sameListing } from "./event-identity";
import { importDateContext } from "./import-dates";
import { redactListing } from "./privacy";
import { importFailureReason } from "./import-failure";
import { SINGAPORE_PLACE, discoverLuma } from "./alexandria.server";
import { recordChecks, type Verification } from "./provenance.server";
import { refreshContext } from "./context-cache.server";
import { DAY, type Directory } from "./credit-policy";
import { beginCredits, type CreditRun } from "./credits.server";
import {
  ProviderPages,
  canonicalUrl,
  compareDirectory,
  directDirectory,
} from "./structured-events.server";
import { completeListing, fire, refreshMonitorCosts, safety } from "./firecrawl.server";
import { classifyBatch, type AiUsage, type Classified, type RawEvent } from "./classify.server";
import { eventUpdate, hasEventChanges } from "./event-changes";
import { fetchImport } from "./import-fetch.server";
import { externalEventHref } from "./event-urls";
import { isProviderPlatform, providerEventUrl, type Platform } from "./provider-pages.server";
import { exactRsvpCount } from "./rsvp-counts";
import type { Tables } from "@/integrations/supabase/types";

const FIELDS =
  "title (original language and script), description, start_time (ISO 8601 with timezone), end_time, location (venue name), address, source_url (absolute event URL), image_url (absolute URL of the event page's main cover image), rsvp_count (number, only when explicitly shown), ticket_capacity (number, only when explicitly shown), tickets_sold (number, only when explicitly shown as sold/registered), tickets_remaining (number, only when explicitly shown as remaining/available), is_approval_required (boolean), price_tier, host_name, host_followers (number), host_event_count (number). Never estimate or invent ticket counts";

function slug(city: string) {
  return city.toLowerCase().replace(/\s+/g, "-");
}

function target(platform: Platform, city: string) {
  const dates = importDateContext();
  switch (platform) {
    case "luma":
      return {
        url: `https://lu.ma/${slug(city)}`,
        goal: `${dates} Extract up to 30 upcoming public AI, software engineering, startup, venture capital, fintech, and crypto events in ${city} only. Ignore past events, events outside ${city}, and unrelated social events. For each return ${FIELDS}.`,
      };
    case "eventbrite":
      return {
        url: `https://www.eventbrite.com/d/${slug(city)}/science-and-tech--events/`,
        goal: `${dates} Extract up to 30 upcoming AI, software engineering, startup, venture capital, fintech, and crypto events in ${city} only. Ignore past events, events outside ${city}, and unrelated listings. For each return ${FIELDS}.`,
      };
    case "meetup":
      return {
        url: `https://www.meetup.com/find/?location=sg--Singapore&source=EVENTS&keywords=tech`,
        goal: `${dates} Extract up to 30 upcoming AI, software engineering, startup, fintech, and crypto meetups physically located in ${city}. Include an online event only when its organizer or event text explicitly identifies it with ${city}. Ignore past events and events or groups based in any other city. host_name is the group name and host_followers is its member count. For each return ${FIELDS}.`,
      };
  }
}

async function scrapeFirecrawl(
  platform: Platform,
  city: string,
  t: ReturnType<typeof target>,
  run?: CreditRun,
): Promise<RawEvent[]> {
  const response = await fire(
    "scrape",
    {
      url: t.url,
      ...safety,
      formats: ["markdown", { type: "json", prompt: t.goal }],
      onlyMainContent: true,
      waitFor: 3000,
      timeout: 235_000,
      location: { country: "SG", languages: ["en"] },
    },
    240_000,
    "POST",
    run ? { run, account: platform, cost: 13 } : undefined,
  );
  return normalizeScraped(response.data?.json ?? response.json, platform, city);
}

type LumaEntry = {
  event?: {
    url?: string;
    name?: string;
    start_at?: string;
    end_at?: string;
    location_type?: string;
    geo_address_info?: { address?: string; full_address?: string };
    cover_url?: string;
  };
  ticket_info?: {
    spots_remaining?: number;
    is_free?: boolean;
    price?: { cents?: number };
    require_approval?: boolean;
  };
  calendar?: { description_short?: string; name?: string };
  hosts?: { name?: string }[];
  guest_count?: number;
  cover_image?: string;
};
// Luma's public Singapore discover list (all public events, not just ones you registered for).
async function fetchLumaDiscover(city: string): Promise<RawEvent[]> {
  const out: RawEvent[] = [];
  let cursor: string | undefined;
  for (let page = 0; page < 5; page++) {
    const u = new URL("https://api.lu.ma/discover/get-paginated-events");
    u.searchParams.set("discover_place_api_id", SINGAPORE_PLACE);
    u.searchParams.set("pagination_limit", "50");
    if (cursor) u.searchParams.set("pagination_cursor", cursor);
    const res = await fetchImport(u, { signal: AbortSignal.timeout(30_000) });
    if (!res.ok) throw new Error(`Luma discover ${res.status}`);
    const d = (await res.json()) as {
      entries?: LumaEntry[];
      has_more?: boolean;
      next_cursor?: string;
    };
    for (const x of d.entries ?? []) {
      const ev = x.event ?? {};
      if (typeof ev.url !== "string" || !ev.url || !ev.start_at || ev.location_type === "online")
        continue;
      const sourceUrl = providerEventUrl(`https://luma.com/${ev.url}`, "luma");
      if (!sourceUrl) continue;
      const geo = ev.geo_address_info ?? {};
      const ti = x.ticket_info ?? {};
      out.push({
        title: String(ev.name ?? ""),
        description:
          typeof x.calendar?.description_short === "string"
            ? x.calendar.description_short
            : undefined,
        start_time: ev.start_at,
        end_time: ev.end_at ?? undefined,
        location: geo.address ?? undefined,
        address: geo.full_address ?? undefined,
        city,
        source_platform: "luma",
        source_url: canonicalUrl(sourceUrl.href),
        image_url: externalEventHref(ev.cover_url) ?? externalEventHref(x.cover_image),
        host_name: x.hosts?.[0]?.name ?? x.calendar?.name ?? undefined,
        rsvp_count: exactRsvpCount(x.guest_count),
        tickets_remaining: typeof ti.spots_remaining === "number" ? ti.spots_remaining : undefined,
        price_tier: ti.is_free
          ? "Free"
          : ti.price?.cents
            ? `$${(ti.price.cents / 100).toFixed(0)}`
            : undefined,
        is_approval_required: !!ti.require_approval,
      } as RawEvent);
    }
    if (!d.has_more || !d.next_cursor) break;
    cursor = d.next_cursor;
  }
  return out;
}

// Luma's discover list only carries a shortened description ("…" at the end). The event page
// endpoint returns the full write-up as a rich-text document, so read it from there instead.
const LUMA_BLOCK = new Set([
  "paragraph",
  "heading",
  "bullet_list",
  "ordered_list",
  "list_item",
  "blockquote",
  "code_block",
]);

function lumaPlain(value: unknown): string {
  if (!value || typeof value !== "object") return "";
  const node = value as { text?: string; content?: unknown[]; type?: string };
  if (typeof node.text === "string") return node.text;
  const kids: unknown[] = Array.isArray(node.content) ? node.content : [];
  if (node.type === "doc") return kids.map(lumaPlain).filter(Boolean).join("\n\n");
  if (node.type && LUMA_BLOCK.has(node.type)) return kids.map(lumaPlain).filter(Boolean).join("\n");
  return kids.map(lumaPlain).join("");
}

const TRUNCATED = /…|\.\.\./;

async function lumaPage(
  url: string,
): Promise<{ cover?: string | undefined; description?: string | undefined }> {
  const slug = providerEventUrl(url, "luma")?.pathname.split("/")[1];
  if (!slug) return {};
  try {
    const r = await fetchImport(`https://api.lu.ma/url?url=${encodeURIComponent(slug)}`, {
      signal: AbortSignal.timeout(10_000),
    });
    if (!r.ok) return {};
    const d = (await r.json()) as {
      data?: { event?: { cover_url?: string }; description_mirror?: unknown };
    };
    const cover = externalEventHref(d.data?.event?.cover_url);
    const text = lumaPlain(d.data?.description_mirror)
      .replace(/\n{3,}/g, "\n\n")
      .trim();
    return { cover, description: text ? text.slice(0, 4000) : undefined };
  } catch {
    return {};
  }
}

class ImportPages extends ProviderPages {
  private lumaPages = new Map<string, ReturnType<typeof lumaPage>>();
  luma(url: string) {
    let page = this.lumaPages.get(url);
    if (!page) {
      page = lumaPage(url);
      this.lumaPages.set(url, page);
    }
    return page;
  }
}
// Cover pictures and full descriptions both come from the event's own page.
async function enrichLuma(
  events: RawEvent[],
  pages: ImportPages,
  stored: Map<string, Existing>,
  run?: CreditRun,
): Promise<RawEvent[]> {
  const need = events.filter(
    (e) => !e.image_url || !e.description || TRUNCATED.test(e.description),
  );
  for (let i = 0; i < need.length; i += 6) {
    await Promise.all(
      need.slice(i, i + 6).map(async (e) => {
        const old = stored.get(e.source_url);
        // Exclude live counts and ticket availability from the static detail cache.
        const key = ["luma-page", e.source_url, e.title, e.start_time, e.description, e.image_url];
        if (
          old?.image_url &&
          old.description &&
          !TRUNCATED.test(old.description) &&
          run?.fresh(key, 2 * DAY)
        ) {
          e.image_url ??= old.image_url;
          if (!e.description || TRUNCATED.test(e.description)) e.description = old.description;
          return;
        }
        const page = await pages.luma(e.source_url);
        if (page.cover && !e.image_url) e.image_url = page.cover;
        if (
          page.description &&
          (!e.description ||
            (TRUNCATED.test(e.description) && page.description.length > e.description.length))
        )
          e.description = page.description;
        if (e.image_url && e.description && !TRUNCATED.test(e.description)) run?.remember(key);
        else if (
          old?.description &&
          TRUNCATED.test(e.description ?? "") &&
          old.description.length > (e.description?.length ?? 0)
        )
          e.description = old.description;
      }),
    );
  }
  return events;
}

const EVENTBRITE_PAGES = {
  tech: "https://www.eventbrite.sg/d/singapore--singapore/science-and-tech--events/",
  startup: "https://www.eventbrite.sg/d/singapore--singapore/business--events/?q=startup",
  ai: "https://www.eventbrite.sg/d/singapore--singapore/ai/",
  fintech: "https://www.eventbrite.sg/d/singapore--singapore/fintech/",
};

async function scrape(
  platform: Platform,
  city: string,
  stored: Map<string, Existing>,
  pages: ImportPages,
  run?: CreditRun,
): Promise<{ events: RawEvent[]; method: Verification["method"]; direct?: Set<string> }> {
  if (platform !== "luma") {
    const base = target(platform, city);
    const targets = platform === "meetup" ? { meetup: base.url } : EVENTBRITE_PAGES;
    const attempts = await Promise.allSettled(
      Object.entries(targets).map(async ([name, url]) => {
        const paid = () => scrapeFirecrawl(platform, city, { ...base, url }, run);
        if (!run?.economy) return { events: await paid(), direct: false };
        const local = await directDirectory(url, platform);
        return compareDirectory(run, name as Directory, local, paid);
      }),
    );
    const rows = new Map<string, RawEvent>();
    const direct = new Set<string>();
    for (const attempt of attempts) {
      if (attempt.status === "rejected") continue;
      for (const row of attempt.value.events) {
        if (rows.has(row.source_url) && (!direct.has(row.source_url) || attempt.value.direct))
          continue;
        if (attempt.value.direct) direct.add(row.source_url);
        else direct.delete(row.source_url);
        rows.set(row.source_url, row);
      }
    }
    if (!rows.size && attempts.every((r) => r.status === "rejected"))
      throw (attempts[0] as PromiseRejectedResult).reason;
    const events = [...rows.values()].slice(0, 60);
    for (let i = 0; i < events.length; i += 6) {
      await Promise.all(
        events.slice(i, i + 6).map(async (e) => {
          const old = stored.get(e.source_url);
          if (
            direct.has(e.source_url) &&
            old &&
            Date.parse(old.start_time) === Date.parse(e.start_time)
          ) {
            // Retain fields only the protected pass saw, including ticket inventory and long descriptions.
            if (old.description && old.description.length > (e.description?.length ?? 0))
              e.description = old.description;
            e.price_tier = old.ticket_price ?? e.price_tier;
            e.host_name = old.host_name ?? e.host_name;
            e.is_approval_required ??= old.is_approval_required;
            e.image_url ??= old.image_url ?? undefined;
            e.location ??= old.venue_name ?? undefined;
            e.address = old.address ?? e.address;
            e.end_time ??= old.end_time ?? undefined;
          }
          // Meetup attendance is live. Reuse the same request for cover, address, end and host.
          if (platform === "meetup" || !e.image_url) {
            const detail = await pages.read(e.source_url, platform, e.start_time);
            e.rsvp_count = detail.rsvp_count;
            e.image_url ??= detail.image_url;
            e.address ??= detail.address;
            e.end_time ??= detail.end_time;
            e.price_tier ??= detail.price_tier;
            e.location ??= detail.location;
            e.host_name ??= detail.host_name;
            e.description ??= detail.description;
          }
        }),
      );
    }
    return { events, direct, method: "Firecrawl Scrape" };
  }
  const [discover] = await Promise.allSettled([fetchLumaDiscover(city)]);
  if (discover.status === "fulfilled" && discover.value.length)
    return { events: await enrichLuma(discover.value, pages, stored, run), method: "Official API" };
  const fallback = await discoverLuma(run);
  if (!fallback.length && discover.status === "rejected") throw discover.reason;
  // Keep the fallback bounded. The ordinary run fills in descriptions on recovery.
  return { events: fallback, method: "Alexandria Structured" };
}

// Rotate a single search through incomplete upcoming listings per daily run.
async function backfillDetails(pages: ProviderPages, run?: CreditRun) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("events")
    .select("id,title,source_url,primary_source,start_time,image_url,address,end_time,updated_at")
    .eq("city", "Singapore")
    .gte("start_time", new Date().toISOString())
    .or("image_url.is.null,address.is.null,end_time.is.null")
    .order("start_time")
    .order("id")
    .limit(100);
  if (!data?.length) return;
  const original = data[Math.floor((Date.now() + 8 * 3600000) / DAY) % data.length]!;
  const row = { ...original };
  if (run?.economy && isProviderPlatform(row.primary_source)) {
    const detail = await pages.read(row.source_url, row.primary_source, row.start_time);
    row.address ??= detail.address ?? null;
    row.image_url ??= detail.image_url ?? null;
    row.end_time ??= detail.end_time ?? null;
  }
  await completeListing(row, run).catch(() => console.warn("Detail search unavailable"));
  const update = eventUpdate(
    original,
    { image_url: row.image_url, address: redactListing(row).address, end_time: row.end_time },
    new Date().toISOString(),
  );
  if (update) {
    const { error } = await supabaseAdmin
      .from("events")
      .update(update)
      .eq("id", row.id)
      .eq("updated_at", original.updated_at);
    if (error) throw error;
  }
}

export async function backfillCovers(pages = new ImportPages(), run?: CreditRun): Promise<number> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("events")
    .select("id,source_url,primary_source,start_time")
    .is("image_url", null)
    .eq("city", "Singapore")
    .gte("start_time", new Date(Date.now() - 86400_000).toISOString())
    .limit(100);
  let n = 0;
  for (const row of data ?? []) {
    if (!isProviderPlatform(row.primary_source)) continue;
    const missing = ["cover", row.source_url, row.start_time];
    if (run?.fresh(missing, DAY)) continue;
    const img =
      (row.primary_source === "luma" ? (await pages.luma(row.source_url)).cover : undefined) ??
      (await pages.read(row.source_url, row.primary_source, row.start_time)).image_url;
    if (!img) run?.remember(missing);
    if (img) {
      await supabaseAdmin
        .from("events")
        .update({ image_url: img, updated_at: new Date().toISOString() })
        .eq("id", row.id);
      n++;
    }
  }
  return n;
}

export function normalizeScraped(
  json: unknown,
  platform: Platform,
  city: string,
  now = Date.now(),
): RawEvent[] {
  const result = Array.isArray(json)
    ? json
    : json && typeof json === "object"
      ? (Object.values(json).find(Array.isArray) ?? [])
      : [];
  type Scraped = {
    title?: unknown;
    description?: unknown;
    start_time?: unknown;
    end_time?: unknown;
    location?: unknown;
    address?: unknown;
    source_url?: unknown;
    image_url?: unknown;
    price_tier?: unknown;
    ticket_capacity?: unknown;
    tickets_sold?: unknown;
    tickets_remaining?: unknown;
    is_approval_required?: unknown;
    rsvp_count?: unknown;
    host_name?: unknown;
    host_followers?: unknown;
    host_event_count?: unknown;
  };
  const earliest = now - 12 * 60 * 60_000;
  const parseDate = (value: unknown) => {
    if (
      typeof value !== "string" ||
      !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/i.test(value)
    )
      return undefined;
    const timestamp = Date.parse(value);
    return Number.isFinite(timestamp) ? timestamp : undefined;
  };
  const optionalCount = (value: unknown) => {
    if (value === null || value === undefined || value === "") return undefined;
    const count = Number(value);
    return Number.isInteger(count) && count >= 0 ? count : undefined;
  };
  return (result as (Scraped | null)[]).flatMap((r) => {
    if (!r?.title) return [];
    const start = parseDate(r.start_time);
    const sourceUrl = providerEventUrl(r.source_url, platform);
    if (start === undefined || start < earliest || !sourceUrl) return [];

    const location = `${String(r.location ?? "")} ${String(r.address ?? "")}`;
    const meetupContext = `${location} ${String(r.host_name ?? "")} ${String(r.title)}`;
    if (
      platform === "meetup" &&
      /\bonline\b/i.test(location) &&
      !/\bsingapore\b|\bsg\b/i.test(meetupContext)
    )
      return [];

    const end = parseDate(r.end_time);
    const sold = optionalCount(r.tickets_sold);
    const capacity = optionalCount(r.ticket_capacity);
    const remaining =
      optionalCount(r.tickets_remaining) ??
      (capacity !== undefined && sold !== undefined ? Math.max(0, capacity - sold) : undefined);
    return [
      {
        title: String(r.title),
        description: r.description ? String(r.description) : undefined,
        start_time: new Date(start).toISOString(),
        end_time: end !== undefined && end > start ? new Date(end).toISOString() : undefined,
        location: r.location ? String(r.location) : undefined,
        address: r.address ? String(r.address) : undefined,
        city,
        source_platform: platform,
        source_url: canonicalUrl(sourceUrl.href),
        image_url: externalEventHref(r.image_url),
        price_tier: r.price_tier ? String(r.price_tier) : undefined,
        tickets_sold: sold,
        tickets_remaining: remaining,
        is_approval_required:
          typeof r.is_approval_required === "boolean" ? r.is_approval_required : undefined,
        // Ignore AI-extracted audience estimates, capacity, followers and sales.
        // Meetup is verified from its event page; Luma uses the public guest_count.
        rsvp_count: undefined,
        host_name: r.host_name ? String(r.host_name) : undefined,
        host_followers: optionalCount(r.host_followers),
        host_event_count: optionalCount(r.host_event_count),
      },
    ];
  });
}

// ---- Dedup ----
export { normalizeTitle, similarity } from "./event-identity";

export { canonicalUrl };
type Existing = Tables<"events">;

async function classifyChanged(
  batch: RawEvent[],
  usage: AiUsage,
  stored: Map<string, Existing>,
  run?: CreditRun,
) {
  if (!run?.economy) return classifyBatch(batch, usage);
  const classes: Classified[] = [];
  const indexes: number[] = [];
  const keys = batch.map((e) => [
    "classification-v1",
    e.source_url,
    e.title,
    e.description,
    e.location,
    e.host_name,
    e.start_time,
  ]);
  for (const [index, e] of batch.entries()) {
    const old = stored.get(e.source_url);
    if (!old && run.fresh(["irrelevant", keys[index]], 2 * DAY)) continue;
    if (
      old &&
      old.summary &&
      (old.category === "AI" || old.category === "Tech" || old.category === "Finance") &&
      run.fresh(["accepted", keys[index], old.id], 7 * DAY)
    ) {
      classes.push({
        index,
        category: old.category,
        confidence: old.confidence ?? 1,
        normalized_title: old.normalized_title,
        normalized_venue: old.venue_name ?? "",
        summary: old.summary,
        why_go: old.why_go,
        tags: old.tags,
      });
    } else indexes.push(index);
  }
  if (!indexes.length) return { classes, heuristic: false };
  const fresh = await classifyBatch(
    indexes.map((i) => batch[i]!),
    usage,
  );
  for (const c of fresh.classes) {
    const index = indexes[c.index]!;
    if (!fresh.heuristic) {
      const old = stored.get(batch[index]!.source_url);
      if (c.category === "Irrelevant" && c.confidence >= 0.8 && !old)
        run.remember(["irrelevant", keys[index]]);
      else if (old && c.category === old.category && c.confidence >= 0.5)
        run.remember(["accepted", keys[index], old.id]);
    }
    classes.push({ ...c, index });
  }
  return { classes: classes.sort((a, b) => a.index - b.index), heuristic: fresh.heuristic };
}

export async function runIngestion(input: { platforms: Platform[]; city?: string }) {
  // App is Singapore-only: ignore any other requested city.
  const opts = { ...input, city: "Singapore" };
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const summary: Record<string, unknown> = {};

  // Close out runs whose request was killed mid-scrape so they never stay "running" forever.
  const { error: cleanupError } = await supabaseAdmin
    .from("ingestion_runs")
    .update({ status: "error", error: "timed out", finished_at: new Date().toISOString() })
    .eq("status", "running")
    .lt("started_at", new Date(Date.now() - 20 * 60_000).toISOString());

  // Single-flight: skip if another run started in the last 20 minutes and is still running.
  const { data: busy, error: busyError } = await supabaseAdmin
    .from("ingestion_runs")
    .select("id")
    .eq("status", "running")
    .gte("started_at", new Date(Date.now() - 20 * 60_000).toISOString())
    .limit(1);
  if (cleanupError || busyError) return { error: "Import status temporarily unavailable" };
  if (busy?.length) return { skipped: "another run in progress" };

  const credits = await beginCredits("main");
  const pages = new ImportPages();
  if (credits && opts.platforms.length === 3) await refreshMonitorCosts(credits);
  try {
    // Run platforms in parallel (3 concurrent scrapes, within the 6-connection budget).
    const results = await Promise.all(
      opts.platforms.map(async (platform) => {
        const { data: run, error: runError } = await supabaseAdmin
          .from("ingestion_runs")
          .insert({ platform, city: opts.city })
          .select("id")
          .single();
        if (runError || !run) return [platform, { error: "Unable to start import" }] as const;
        const runId = run.id;
        try {
          const from = new Date(Date.now() - 86400_000).toISOString();
          const { data: existingRows, error: readError } = await supabaseAdmin
            .from("events")
            .select("*")
            .eq("city", opts.city)
            .gte("start_time", from);
          if (readError) throw Error("Existing listings unavailable");
          const stored = new Map((existingRows ?? []).map((row) => [row.source_url, row]));
          const existing = ((existingRows ?? []) as Existing[]).map((row) => ({
            row,
            identity: listingIdentity(row),
          }));

          const { events, method, direct } = await scrape(
            platform,
            opts.city,
            stored,
            pages,
            credits,
          );
          const at = new Date().toISOString();
          const verified: Verification[] = [];
          const raw = events.slice(0, platform === "luma" ? 150 : 60).map(redactListing);
          let kept = 0;
          let merged = 0;
          const usage: AiUsage = { calls: 0, input: 0, output: 0, provider: null };

          for (let i = 0; i < raw.length; i += 20) {
            const batch = raw.slice(i, i + 20);
            const { classes, heuristic } = await classifyChanged(batch, usage, stored, credits);
            for (const c of classes.map(redactListing)) {
              if (c.category === "Irrelevant" || c.confidence < 0.5) continue;
              const e = batch[c.index];
              if (!e) continue;
              const sourceMethod = direct?.has(e.source_url) ? "Public event page" : method;
              const identity = listingIdentity({
                title: e.title,
                start_time: e.start_time,
                normalized_title: c.normalized_title,
              });
              // An exact source URL wins even when another listing has a similar title.
              const match =
                existing.find(({ row }) => row.source_url === e.source_url) ??
                existing.find((saved) => sameListing(saved.identity, identity));
              const dup = match?.row;
              if (dup && dup.source_url !== e.source_url) {
                credits?.event(platform, dup.id);
                const links = { ...((dup.additional_links as Record<string, string>) ?? {}) };
                if (dup.primary_source !== platform) links[platform] = e.source_url;
                const update = eventUpdate(
                  dup,
                  { additional_links: links },
                  new Date().toISOString(),
                );
                if (update) {
                  const { error } = await supabaseAdmin
                    .from("events")
                    .update(update)
                    .eq("id", dup.id);
                  if (error) throw error;
                  Object.assign(dup, update);
                  merged++;
                }
                continue;
              }
              const aiFields = {
                normalized_title: identity.normalized,
                summary: c.summary,
                why_go: c.why_go,
                tags: c.tags,
                category: c.category,
                confidence: c.confidence,
              };
              // Sparse directory cards and fallback imports must preserve richer saved details.
              const prior = dup;
              const baseRow = redactListing({
                title: e.title,
                description: e.description ?? prior?.description ?? null,
                start_time: e.start_time,
                end_time: e.end_time ?? dup?.end_time ?? null,
                city: e.city,
                venue_name: c.normalized_venue || e.location || prior?.venue_name || null,
                address: e.address ?? dup?.address ?? null,
                host_name: e.host_name ?? prior?.host_name ?? null,
                host_followers: e.host_followers ?? prior?.host_followers ?? null,
                host_event_count: e.host_event_count ?? prior?.host_event_count ?? null,
                primary_source: platform,
                source_url: e.source_url,
                image_url: e.image_url ?? dup?.image_url ?? null,
                is_approval_required:
                  e.is_approval_required ?? prior?.is_approval_required ?? false,
                ticket_price: e.price_tier ?? prior?.ticket_price ?? null,
                tickets_sold: e.tickets_sold ?? prior?.tickets_sold ?? null,
                tickets_remaining: e.tickets_remaining ?? prior?.tickets_remaining ?? null,
                rsvp_count: e.rsvp_count ?? prior?.rsvp_count ?? 0,
              });
              // Retain AI copy on unchanged source data: regenerated wording is not a source update.
              // Keyword fallback must also never replace existing AI enrichment.
              const candidate =
                dup && (heuristic || (!hasEventChanges(dup, baseRow) && dup.summary))
                  ? baseRow
                  : { ...baseRow, ...aiFields };
              const now = new Date().toISOString();
              const update = dup ? eventUpdate(dup, candidate, now) : null;
              if (dup && !update) {
                credits?.event(platform, dup.id);
                verified.push({ id: dup.id, url: e.source_url, at, method: sourceMethod });
                kept++;
                continue;
              }
              const { data: up, error } =
                dup && update
                  ? await supabaseAdmin
                      .from("events")
                      .update(update)
                      .eq("id", dup.id)
                      .select("*")
                      .single()
                  : await supabaseAdmin
                      .from("events")
                      .upsert(
                        { ...baseRow, ...aiFields, updated_at: now },
                        { onConflict: "source_url" },
                      )
                      .select("*")
                      .single();
              if (error) {
                console.error("event write skipped", platform);
                continue;
              }
              if (up) {
                credits?.event(platform, up.id);
                verified.push({ id: up.id, url: e.source_url, at, method: sourceMethod });
                const saved = { row: up, identity: listingIdentity(up) };
                if (match) Object.assign(match, saved);
                else existing.push(saved);
              }
              kept++;
            }
          }
          await recordChecks(platform, verified);
          await supabaseAdmin
            .from("ingestion_runs")
            .update({
              status: "ok",
              found: raw.length,
              kept,
              merged,
              ai_calls: usage.calls,
              ai_input_tokens: usage.input,
              ai_output_tokens: usage.output,
              ai_provider: usage.provider,
              error: usage.fallbackError ?? null,
              finished_at: new Date().toISOString(),
            })
            .eq("id", runId);
          return [platform, { found: raw.length, kept, merged }] as const;
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          await supabaseAdmin
            .from("ingestion_runs")
            .update({
              status: "error",
              error: importFailureReason(msg),
              finished_at: new Date().toISOString(),
            })
            .eq("id", runId);
          return [platform, { error: "Import failed" }] as const;
        }
      }),
    );
    for (const [platform, result] of results) summary[platform] = result;
    await mergeDuplicates(credits).catch(() => console.error("duplicate merge failed"));
    const context =
      opts.platforms.length === 3
        ? refreshContext(credits).catch(() => {
            console.warn("Context refresh unavailable");
            return { error: "Unavailable" };
          })
        : null;
    await backfillDetails(pages, credits).catch(() => console.warn("Detail search unavailable"));
    await backfillCovers(pages, credits).catch(() => console.error("cover backfill failed"));
    if (context) summary["context"] = await context;
    return summary;
  } finally {
    await credits?.save();
  }
}

const SOURCE_RANK: Record<string, number> = { luma: 0, meetup: 1, eventbrite: 2 };

/**
 * Sources import in parallel, so each can miss events another source just inserted.
 * After every run, fold same-event rows into one (Luma preferred), keeping the other
 * sources as additional links.
 */
export async function mergeDuplicates(credits?: CreditRun): Promise<number> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("events")
    .select(
      "id,title,normalized_title,start_time,primary_source,source_url,additional_links,image_url,created_at",
    )
    .gte("start_time", new Date(Date.now() - 86400_000).toISOString())
    .order("created_at");
  const rows = (data ?? []).sort(
    (a, b) => (SOURCE_RANK[a.primary_source] ?? 9) - (SOURCE_RANK[b.primary_source] ?? 9),
  );
  const keepers: { row: (typeof rows)[number]; identity: ReturnType<typeof listingIdentity> }[] =
    [];
  let removed = 0;
  for (const r of rows) {
    const identity = listingIdentity(r);
    const k = keepers.find((saved) => sameListing(saved.identity, identity))?.row;
    if (!k) {
      keepers.push({ row: r, identity });
      continue;
    }
    const links: Record<string, string> = {
      ...((k.additional_links as Record<string, string>) ?? {}),
      ...((r.additional_links as Record<string, string>) ?? {}),
    };
    if (r.primary_source !== k.primary_source) links[r.primary_source] = r.source_url;
    delete links[k.primary_source];
    const update = eventUpdate(
      k,
      { additional_links: links, image_url: k.image_url ?? r.image_url },
      new Date().toISOString(),
    );
    if (update) {
      const { error } = await supabaseAdmin.from("events").update(update).eq("id", k.id);
      if (error) throw error;
      Object.assign(k, update);
    }
    const { error } = await supabaseAdmin.from("events").delete().eq("id", r.id);
    if (error) throw error;
    credits?.merged(r.id, k.id);
    removed++;
  }
  return removed;
}
