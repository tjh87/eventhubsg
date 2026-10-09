import { classifyBatch, type AiUsage, type RawEvent } from "./classify.server";

type Platform = "luma" | "eventbrite" | "meetup";

const FIELDS =
  "title, description, start_time (ISO 8601 with timezone), end_time, location (venue name), address, source_url (absolute event URL), image_url (absolute URL of the event page's main cover image), rsvp_count (number, only when explicitly shown), ticket_capacity (number, only when explicitly shown), tickets_sold (number, only when explicitly shown as sold/registered), tickets_remaining (number, only when explicitly shown as remaining/available), is_approval_required (boolean), price_tier, host_name, host_followers (number), host_event_count (number). Never estimate or invent ticket counts";

function currentDate() {
  return new Date().toISOString().slice(0, 10);
}

function currentYear() {
  return new Date().getUTCFullYear();
}

function slug(city: string) {
  return city.toLowerCase().replace(/\s+/g, "-");
}

function target(platform: Platform, city: string) {
  switch (platform) {
    case "luma":
      return {
        url: `https://lu.ma/${slug(city)}`,
        goal: `Today is ${currentDate()}. Extract up to 30 upcoming public AI, software engineering, startup, venture capital, fintech, and crypto events in ${city} only. Ignore past events, events outside ${city}, and unrelated social events. Preserve the displayed ${currentYear()} date and timezone exactly. For each return ${FIELDS}.`,
      };
    case "eventbrite":
      return {
        url: `https://www.eventbrite.com/d/${slug(city)}/science-and-tech--events/`,
        goal: `Today is ${currentDate()}. Extract up to 30 upcoming AI, software engineering, startup, venture capital, fintech, and crypto events in ${city} only. Ignore past events, events outside ${city}, and unrelated listings. Preserve the displayed ${currentYear()} date and timezone exactly. For each return ${FIELDS}.`,
      };
    case "meetup":
      return {
        url: `https://www.meetup.com/find/?location=sg--Singapore&source=EVENTS&keywords=tech`,
        goal: `Today is ${currentDate()}. Extract up to 30 upcoming AI, software engineering, startup, fintech, and crypto meetups physically located in ${city}. Include an online event only when its organizer or event text explicitly identifies it with ${city}. Ignore past events and events or groups based in any other city. Preserve the displayed ${currentYear()} date and timezone exactly. host_name is the group name and host_followers is its member count. For each return ${FIELDS}.`,
      };
  }
}

async function scrapeTinyFish(platform: Platform, city: string, t = target(platform, city)): Promise<RawEvent[]> {
  const apiKey = process.env["TINYFISH_API_KEY"];
  if (!apiKey) throw new Error("TinyFish is not configured");
  const res = await fetch("https://agent.tinyfish.ai/v1/automation/run-sse", {
    method: "POST",
    // Cap slow agent runs so a hung scrape falls back to Firecrawl instead of blocking.
    // Keep well under the host's request lifetime so the Firecrawl fallback still has time.
    signal: AbortSignal.timeout(4 * 60_000),
    headers: {
      "X-API-Key": apiKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      url: t.url,
      goal: `${t.goal} Respond with ONLY a JSON array of event objects.`,
      browser_profile: "stealth",
    }),
  });
  if (!res.ok)
    throw new Error(`TinyFish ${platform} ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const text = await res.text();
  // SSE stream: take the resultJson/result from the last COMPLETE event.
  let result: unknown;
  for (const line of text.split("\n")) {
    if (!line.startsWith("data:")) continue;
    try {
      const evt = JSON.parse(line.slice(5).trim()) as {
        type?: string;
        status?: string;
        resultJson?: unknown;
        result?: unknown;
      };
      if (evt.type === "COMPLETE" || evt.status === "COMPLETED") {
        result = evt.resultJson ?? evt.result ?? result;
      }
    } catch {
      // ignore non-JSON stream lines
    }
  }
  if (result === undefined) throw new Error(`TinyFish ${platform}: no result in stream`);
  if (typeof result === "string") {
    const match = result.match(/\[[\s\S]*\]/);
    result = match ? JSON.parse(match[0]) : [];
  }
  return normalizeScraped(result, platform, city);
}

async function scrapeFirecrawl(platform: Platform, city: string, t = target(platform, city)): Promise<RawEvent[]> {
  const connectionKey = process.env["FIRECRAWL_API_KEY"];
  const lovableKey = process.env["LOVABLE_API_KEY"];
  if (!connectionKey || !lovableKey) throw new Error("Firecrawl is not configured");
  const res = await fetch("https://connector-gateway.lovable.dev/firecrawl/v2/scrape", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${lovableKey}`,
      "X-Connection-Api-Key": connectionKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      url: t.url,
      formats: [{ type: "json", prompt: t.goal }],
      onlyMainContent: true,
      waitFor: 3000,
      location: { country: "SG", languages: ["en"] },
    }),
  });
  if (!res.ok)
    throw new Error(`Firecrawl ${platform} ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const response = (await res.json()) as { data?: { json?: unknown }; json?: unknown };
  return normalizeScraped(response.data?.json ?? response.json, platform, city);
}

// Personal Luma calendar (events from calendars the owner follows), via private ICS link.
async function fetchLumaIcs(city: string): Promise<RawEvent[]> {
  const url = process.env["LUMA_ICS_URL"];
  if (!url) return [];
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Luma ICS ${res.status}`);
  const text = (await res.text()).replace(/\r?\n[ \t]/g, "");
  const unescape = (s: string) =>
    s.replace(/\\n/gi, "\n").replace(/\\,/g, ",").replace(/\\;/g, ";").replace(/\\\\/g, "\\");
  const toIso = (v?: string) => {
    const m = v?.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z?$/);
    return m ? `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}Z` : undefined;
  };
  const earliest = Date.now() - 12 * 60 * 60_000;
  const out: RawEvent[] = [];
  for (const block of text.split("BEGIN:VEVENT").slice(1)) {
    const get = (k: string) => block.match(new RegExp(`^${k}(?:;[^:\\n]*)?:(.*)$`, "m"))?.[1];
    const start = toIso(get("DTSTART"));
    const title = get("SUMMARY");
    if (!start || !title || Date.parse(start) < earliest) continue;
    const desc = unescape(get("DESCRIPTION") ?? "");
    const link = desc.match(/https:\/\/(?:luma\.com|lu\.ma)\/[^\s?]+/i)?.[0];
    if (!link) continue;
    const location = unescape(get("LOCATION") ?? "");
    const blob = `${location} ${desc}`;
    if (/zoom\.us|google meet|\bonline\b/i.test(location) && !/singapore/i.test(blob)) continue;
    const host = desc.match(/Hosted by (.+)$/m)?.[1];
    out.push({
      title: unescape(title),
      description: desc.replace(/^Get up-to-date information at:.*\n+/i, "").slice(0, 2000),
      start_time: start,
      end_time: toIso(get("DTEND")),
      location: location || undefined,
      city,
      source_platform: "luma",
      source_url: canonicalUrl(link),
      host_name: host,
      rsvp_count: 0,
      is_approval_required: false,
    });
  }
  // Private record of the owner's Luma registrations (service-role only table).
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const now = new Date().toISOString();
  if (out.length) {
    await supabaseAdmin
      .from("luma_registrations")
      .upsert(out.map((e) => ({ source_url: e.source_url, status: "registered", synced_at: now })));
    await supabaseAdmin.from("luma_registrations").delete().lt("synced_at", now);
  }
  return out;
}

// Luma's public Singapore discover list (all public events, not just ones you registered for).
async function fetchLumaDiscover(city: string): Promise<RawEvent[]> {
  const out: RawEvent[] = [];
  let cursor: string | undefined;
  for (let page = 0; page < 5; page++) {
    const u = new URL("https://api.lu.ma/discover/get-paginated-events");
    u.searchParams.set("discover_place_api_id", "discplace-mUbtdfNjfWaLQ72");
    u.searchParams.set("pagination_limit", "50");
    if (cursor) u.searchParams.set("pagination_cursor", cursor);
    const res = await fetch(u, { signal: AbortSignal.timeout(30_000) });
    if (!res.ok) throw new Error(`Luma discover ${res.status}`);
    const d = (await res.json()) as { entries?: any[]; has_more?: boolean; next_cursor?: string };
    for (const x of d.entries ?? []) {
      const ev = x.event ?? {};
      if (!ev.url || !ev.start_at || ev.location_type === "online") continue;
      const geo = ev.geo_address_info ?? {};
      const ti = x.ticket_info ?? {};
      out.push({
        title: String(ev.name ?? ""),
        description: typeof x.calendar?.description_short === "string" ? x.calendar.description_short : undefined,
        start_time: ev.start_at,
        end_time: ev.end_at ?? undefined,
        location: geo.address ?? undefined,
        address: geo.full_address ?? undefined,
        city,
        source_platform: "luma",
        source_url: canonicalUrl(`https://luma.com/${ev.url}`),
        image_url: ev.cover_url ?? x.cover_image ?? undefined,
        host_name: x.hosts?.[0]?.name ?? x.calendar?.name ?? undefined,
        rsvp_count: typeof x.guest_count === "number" ? x.guest_count : 0,
        tickets_remaining: typeof ti.spots_remaining === "number" ? ti.spots_remaining : undefined,
        price_tier: ti.is_free ? "Free" : ti.price?.cents ? `$${(ti.price.cents / 100).toFixed(0)}` : undefined,
        is_approval_required: !!ti.require_approval,
      } as RawEvent);
    }
    if (!d.has_more || !d.next_cursor) break;
    cursor = d.next_cursor;
  }
  return out;
}

// Fill in missing cover pictures from the event's own page.
async function fetchCover(url: string): Promise<string | undefined> {
  try {
    const slug = url.match(/^https:\/\/(?:luma\.com|lu\.ma)\/([^/?#]+)/i)?.[1];
    if (slug) {
      const r = await fetch(`https://api.lu.ma/url?url=${slug}`, { signal: AbortSignal.timeout(10_000) });
      if (r.ok) {
        const d = (await r.json()) as { data?: { event?: { cover_url?: string } } };
        if (d.data?.event?.cover_url) return d.data.event.cover_url;
      }
    }
    const r = await fetch(url, { signal: AbortSignal.timeout(10_000), headers: { "User-Agent": "Mozilla/5.0" } });
    if (!r.ok) return undefined;
    const html = (await r.text()).slice(0, 300_000);
    const m =
      html.match(/<meta[^>]+(?:property|name)=["'](?:og:image|twitter:image)["'][^>]+content=["']([^"']+)/i) ??
      html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["'](?:og:image|twitter:image)["']/i);
    const img = m?.[1]?.replace(/&amp;/g, "&");
    return img && /^https:\/\//i.test(img) ? img : undefined;
  } catch {
    return undefined;
  }
}

async function fillCovers(events: RawEvent[]): Promise<RawEvent[]> {
  const missing = events.filter((e) => !e.image_url);
  for (let i = 0; i < missing.length; i += 6) {
    await Promise.all(
      missing.slice(i, i + 6).map(async (e) => {
        e.image_url = await fetchCover(e.source_url);
      }),
    );
  }
  return events;
}

async function scrapePublic(platform: Platform, city: string, t = target(platform, city)): Promise<RawEvent[]> {
  try {
    return await scrapeTinyFish(platform, city, t);
  } catch (err) {
    console.error(`TinyFish ${platform} failed, falling back to Firecrawl:`, err);
    return scrapeFirecrawl(platform, city, t);
  }
}

// Eventbrite's single tech category page lists very few Singapore events, so search several pages in parallel.
const EVENTBRITE_PAGES = [
  "https://www.eventbrite.sg/d/singapore--singapore/science-and-tech--events/",
  "https://www.eventbrite.sg/d/singapore--singapore/business--events/?q=startup",
  "https://www.eventbrite.sg/d/singapore--singapore/ai/",
  "https://www.eventbrite.sg/d/singapore--singapore/fintech/",
];

async function scrapeEventbrite(city: string): Promise<RawEvent[]> {
  const base = target("eventbrite", city);
  const results = await Promise.allSettled(
    EVENTBRITE_PAGES.map((url) => scrapePublic("eventbrite", city, { ...base, url })),
  );
  const ok = results.flatMap((r) => (r.status === "fulfilled" ? r.value : []));
  if (!ok.length && results.every((r) => r.status === "rejected")) throw (results[0] as PromiseRejectedResult).reason;
  const byUrl = new Map<string, RawEvent>();
  for (const e of ok) if (!byUrl.has(e.source_url)) byUrl.set(e.source_url, e);
  return [...byUrl.values()];
}

async function scrape(platform: Platform, city: string): Promise<RawEvent[]> {
  if (platform === "eventbrite") return fillCovers(await scrapeEventbrite(city));
  if (platform !== "luma") return fillCovers(await scrapePublic(platform, city));
  const [pub, ics] = await Promise.allSettled([fetchLumaDiscover(city), fetchLumaIcs(city)]);
  const a = pub.status === "fulfilled" ? pub.value : [];
  const b = ics.status === "fulfilled" ? ics.value : [];
  if (pub.status === "rejected") console.error("Luma discover failed:", pub.reason);
  if (pub.status === "rejected" && ics.status === "rejected") throw pub.reason;
  const byUrl = new Map(a.map((e) => [e.source_url, e]));
  // Prefer discover data (has pictures, counts); keep ICS-only registrations too.
  const merged = [...a, ...b.filter((e) => !byUrl.has(e.source_url))];
  return fillCovers(merged);
}

export async function backfillCovers(): Promise<number> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("events")
    .select("id,source_url")
    .is("image_url", null)
    .gte("start_time", new Date(Date.now() - 86400_000).toISOString())
    .limit(100);
  let n = 0;
  for (const row of data ?? []) {
    const img = await fetchCover(row.source_url);
    if (img) {
      await supabaseAdmin.from("events").update({ image_url: img }).eq("id", row.id);
      n++;
    }
  }
  return n;
}

function normalizeScraped(json: unknown, platform: Platform, city: string): RawEvent[] {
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
  const earliest = Date.now() - 12 * 60 * 60_000;
  const allowedHost = {
    luma: /(^|\.)(?:luma\.com|lu\.ma)$/i,
    eventbrite: /(^|\.)eventbrite\.com$/i,
    meetup: /(^|\.)meetup\.com$/i,
  }[platform];
  const normalizeUpcomingDate = (value: unknown) => {
    const date = new Date(String(value ?? ""));
    if (!Number.isFinite(date.getTime())) return undefined;
    if (date.getTime() < earliest) {
      const now = new Date();
      date.setUTCFullYear(now.getUTCFullYear());
      if (date.getTime() < earliest) date.setUTCFullYear(now.getUTCFullYear() + 1);
    }
    return date.toISOString();
  };
  const optionalCount = (value: unknown) => {
    if (value === null || value === undefined || value === "") return undefined;
    const count = Number(value);
    return Number.isInteger(count) && count >= 0 ? count : undefined;
  };
  return ((result as Scraped[]) ?? [])
    .filter((r) => {
      const timestamp = Date.parse(normalizeUpcomingDate(r?.start_time) ?? "");
      const url = String(r?.source_url ?? "");
      const location = `${String(r?.location ?? "")} ${String(r?.address ?? "")}`;
      const meetupContext = `${location} ${String(r?.host_name ?? "")} ${String(r?.title ?? "")}`;
      const isUnqualifiedOnlineMeetup =
        platform === "meetup" &&
        /\bonline\b/i.test(location) &&
        !/\bsingapore\b|\bsg\b/i.test(meetupContext);
      let host = "";
      try {
        host = new URL(url).hostname;
      } catch {
        return false;
      }
      return (
        r?.title &&
        Number.isFinite(timestamp) &&
        timestamp >= earliest &&
        allowedHost.test(host) &&
        !isUnqualifiedOnlineMeetup
      );
    })
    .map((r) => {
      const sold = optionalCount(r.tickets_sold);
      const explicitRemaining = optionalCount(r.tickets_remaining);
      const capacity = optionalCount(r.ticket_capacity);
      const remaining = explicitRemaining ?? (capacity !== undefined && sold !== undefined
        ? Math.max(0, capacity - sold)
        : undefined);
      return {
      title: String(r.title),
      description: r.description ? String(r.description) : undefined,
      start_time: normalizeUpcomingDate(r.start_time) ?? new Date().toISOString(),
      end_time: r.end_time ? normalizeUpcomingDate(r.end_time) : undefined,
      location: r.location ? String(r.location) : undefined,
      address: r.address ? String(r.address) : undefined,
      city,
      source_platform: platform,
      source_url: canonicalUrl(String(r.source_url)),
      image_url:
        r.image_url && /^https:\/\//i.test(String(r.image_url)) ? String(r.image_url) : undefined,
      price_tier: r.price_tier ? String(r.price_tier) : undefined,
      tickets_sold: sold,
      tickets_remaining: remaining,
      is_approval_required: Boolean(r.is_approval_required),
      rsvp_count: Number(r.rsvp_count) || 0,
      host_name: r.host_name ? String(r.host_name) : undefined,
      host_followers: optionalCount(r.host_followers),
      host_event_count: optionalCount(r.host_event_count),
      };
    });
}

// ---- Dedup ----
export function normalizeTitle(t: string) {
  return t
    .toLowerCase()
    .replace(/^\s*\[[^\]]*\]\s*/, "")
    .replace(/^[\w\s]{2,20}:\s+/, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function bigrams(s: string) {
  const m = new Map<string, number>();
  for (let i = 0; i < s.length - 1; i++) {
    const b = s.slice(i, i + 2);
    m.set(b, (m.get(b) ?? 0) + 1);
  }
  return m;
}

/** Strip tracking params/fragments so the same page never yields two rows. */
export function canonicalUrl(raw: string) {
  try {
    const u = new URL(raw);
    u.hash = "";
    u.search = "";
    u.hostname = u.hostname
      .toLowerCase()
      .replace(/^lu\.ma$/, "luma.com")
      .replace(/^(www\.)?eventbrite\.[a-z.]+$/, "www.eventbrite.com");
    return u.toString().replace(/\/$/, "");
  } catch {
    return raw;
  }
}
const sgDay = (iso: string) =>
  new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Singapore" });

export function similarity(a: string, b: string) {
  if (a === b) return 1;
  if (a.length < 2 || b.length < 2) return 0;
  const A = bigrams(a);
  const B = bigrams(b);
  let hit = 0;
  for (const [k, v] of A) hit += Math.min(v, B.get(k) ?? 0);
  return (2 * hit) / (a.length - 1 + (b.length - 1));
}

const WINDOW = 90 * 60_000;

type Existing = {
  id: string;
  normalized_title: string;
  start_time: string;
  additional_links: Record<string, string>;
  source_url: string;
};

export async function runIngestion(input: { platforms: Platform[]; city?: string }) {
  // App is Singapore-only: ignore any other requested city.
  const opts = { ...input, city: "Singapore" };
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const summary: Record<string, unknown> = {};

  // Close out runs whose request was killed mid-scrape so they never stay "running" forever.
  await supabaseAdmin
    .from("ingestion_runs")
    .update({ status: "error", error: "timed out", finished_at: new Date().toISOString() })
    .eq("status", "running")
    .lt("started_at", new Date(Date.now() - 20 * 60_000).toISOString());

  // Single-flight: skip if another run started in the last 20 minutes and is still running.
  const { data: busy } = await supabaseAdmin
    .from("ingestion_runs")
    .select("id")
    .eq("status", "running")
    .gte("started_at", new Date(Date.now() - 20 * 60_000).toISOString())
    .limit(1);
  if (busy?.length) return { skipped: "another run in progress" };

  // Run platforms in parallel (3 concurrent scrapes, within the 6-connection budget).
  const results = await Promise.all(
    opts.platforms.map(async (platform) => {
      const { data: run } = await supabaseAdmin
        .from("ingestion_runs")
        .insert({ platform, city: opts.city })
        .select("id")
        .single();
      const runId = run?.id;
      try {
        const raw = (await scrape(platform, opts.city)).slice(0, platform === "luma" ? 150 : 60);
        let kept = 0;
        let merged = 0;
        const usage: AiUsage = { calls: 0, input: 0, output: 0, provider: null };

      const from = new Date(Date.now() - 86400_000).toISOString();
      const { data: existingRows } = await supabaseAdmin
        .from("events")
        .select("id,normalized_title,start_time,additional_links,source_url")
        .gte("start_time", from);
      const existing = (existingRows ?? []) as Existing[];

      for (let i = 0; i < raw.length; i += 20) {
        const batch = raw.slice(i, i + 20);
        const { classes, heuristic } = await classifyBatch(batch, usage);
        for (const c of classes) {
          if (c.category === "Irrelevant" || c.confidence < 0.5) continue;
          const e = batch[c.index];
          if (!e) continue;
          const norm = normalizeTitle(c.normalized_title || e.title);
          const t = Date.parse(e.start_time);
          const dup = existing.find(
            (x) =>
              x.source_url === e.source_url ||
              (x.normalized_title === norm && sgDay(x.start_time) === sgDay(e.start_time)) ||
              (Math.abs(Date.parse(x.start_time) - t) <= WINDOW &&
                similarity(x.normalized_title, norm) > 0.82),
          );
          if (dup && dup.source_url !== e.source_url) {
            const links = { ...(dup.additional_links ?? {}), [platform]: e.source_url };
            await supabaseAdmin
              .from("events")
              .update({ additional_links: links, updated_at: new Date().toISOString() })
              .eq("id", dup.id);
            dup.additional_links = links;
            merged++;
            continue;
          }
          const aiFields = {
            normalized_title: norm,
            summary: c.summary,
            why_go: c.why_go,
            tags: c.tags,
            category: c.category,
            confidence: c.confidence,
          };
          const baseRow = {
            title: e.title,
            description: e.description ?? null,
            start_time: e.start_time,
            end_time: e.end_time ?? null,
            city: e.city,
            venue_name: c.normalized_venue || e.location || null,
            address: e.address ?? null,
            host_name: e.host_name ?? null,
            host_followers: e.host_followers ?? null,
            host_event_count: e.host_event_count ?? null,
            primary_source: platform,
            source_url: e.source_url,
            image_url: e.image_url ?? null,
            is_approval_required: e.is_approval_required ?? false,
            ticket_price: e.price_tier ?? null,
            tickets_sold: e.tickets_sold ?? null,
            tickets_remaining: e.tickets_remaining ?? null,
            rsvp_count: e.rsvp_count ?? 0,
            updated_at: new Date().toISOString(),
          };
          // Keyword-fallback results must never overwrite an existing event's AI summary/why-go/category.
          const { data: up } =
            heuristic && dup
              ? await supabaseAdmin.from("events").update(baseRow).eq("id", dup.id).select("id").single()
              : await supabaseAdmin
                  .from("events")
                  .upsert({ ...baseRow, ...aiFields }, { onConflict: "source_url" })
                  .select("id")
                  .single();
          if (up)
            existing.push({
              id: up.id,
              normalized_title: norm,
              start_time: e.start_time,
              additional_links: {},
              source_url: e.source_url,
            });
          kept++;
        }
      }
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
        .eq("id", runId ?? "");
        return [platform, { found: raw.length, kept, merged }] as const;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        await supabaseAdmin
          .from("ingestion_runs")
          .update({
            status: "error",
            error: msg.slice(0, 500),
            finished_at: new Date().toISOString(),
          })
          .eq("id", runId ?? "");
        return [platform, { error: msg }] as const;
      }
    }),
  );
  for (const [platform, result] of results) summary[platform] = result;
  await mergeDuplicates().catch((err) => console.error("duplicate merge failed", err));
  await backfillCovers().catch((err) => console.error("cover backfill failed", err));
  return summary;
}

const SOURCE_RANK: Record<string, number> = { luma: 0, meetup: 1, eventbrite: 2 };

/**
 * Sources import in parallel, so each can miss events another source just inserted.
 * After every run, fold same-event rows into one (Luma preferred), keeping the other
 * sources as additional links and moving any attendance over.
 */
export async function mergeDuplicates(): Promise<number> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("events")
    .select("id,title,normalized_title,start_time,primary_source,source_url,additional_links,image_url,created_at")
    .gte("start_time", new Date(Date.now() - 86400_000).toISOString())
    .order("created_at");
  const rows = (data ?? []).sort(
    (a, b) => (SOURCE_RANK[a.primary_source] ?? 9) - (SOURCE_RANK[b.primary_source] ?? 9),
  );
  const keepers: typeof rows = [];
  let removed = 0;
  for (const r of rows) {
    // Compare both raw titles and AI-cleaned titles: each source may be cleaned differently.
    const names = (e: { title: string; normalized_title: string }) =>
      [normalizeTitle(e.title), normalizeTitle(e.normalized_title || e.title)];
    const mine = names(r);
    const k = keepers.find((x) => {
      const theirs = names(x);
      const sameDay = sgDay(x.start_time) === sgDay(r.start_time);
      const close = Math.abs(Date.parse(x.start_time) - Date.parse(r.start_time)) <= WINDOW;
      return mine.some((a) =>
        theirs.some((b) => (a === b && sameDay) || (close && similarity(a, b) > 0.82)),
      );
    });
    if (!k) {
      keepers.push(r);
      continue;
    }
    const links: Record<string, string> = {
      ...((k.additional_links as Record<string, string>) ?? {}),
      ...((r.additional_links as Record<string, string>) ?? {}),
    };
    if (r.primary_source !== k.primary_source) links[r.primary_source] = r.source_url;
    delete links[k.primary_source];
    await supabaseAdmin
      .from("events")
      .update({ additional_links: links, image_url: k.image_url ?? r.image_url, updated_at: new Date().toISOString() })
      .eq("id", k.id);
    k.additional_links = links;
    // Move attendance to the kept event; drop rows that would duplicate an existing one.
    const { data: att } = await supabaseAdmin.from("event_attendance").select("id,user_id").eq("event_id", r.id);
    for (const a of att ?? []) {
      const { data: has } = await supabaseAdmin
        .from("event_attendance").select("id").eq("event_id", k.id).eq("user_id", a.user_id).maybeSingle();
      if (has) await supabaseAdmin.from("event_attendance").delete().eq("id", a.id);
      else await supabaseAdmin.from("event_attendance").update({ event_id: k.id }).eq("id", a.id);
    }
    await supabaseAdmin.from("events").delete().eq("id", r.id);
    removed++;
  }
  return removed;
}
