import { classifyBatch, GatewayError, type RawEvent } from "./classify.server";

type Platform = "luma" | "eventbrite" | "meetup";

const FIELDS =
  "title, description, start_time (ISO 8601 with timezone), end_time, location (venue name), address, source_url (absolute event URL), image_url (absolute URL of the event page's main cover image), rsvp_count (number), is_approval_required (boolean), price_tier, host_name, host_followers (number), host_event_count (number)";

function slug(city: string) {
  return city.toLowerCase().replace(/\s+/g, "-");
}

function target(platform: Platform, city: string) {
  switch (platform) {
    case "luma":
      return {
        url: "https://lu.ma/discover",
        goal: `Logged-in session. Open the discover feed and the user's subscribed calendars. Scroll fully and extract upcoming tech, AI and finance events in ${city}. Open each event page for details. For each return ${FIELDS}. Return a JSON array.`,
        profile: true,
      };
    case "eventbrite":
      return {
        url: `https://www.eventbrite.com/d/${slug(city)}/science-and-tech--events/`,
        goal: `Dismiss any cookie or bot challenge, scroll the search results to load all events, then extract each event. For each return ${FIELDS}. Return a JSON array.`,
        profile: false,
      };
    case "meetup":
      return {
        url: `https://www.meetup.com/find/?keywords=technology&location=${encodeURIComponent(city)}&source=EVENTS`,
        goal: `Scroll to load all results and extract upcoming AI, tech and fintech meetups. host_name is the group name, host_followers is group member count. For each return ${FIELDS}. Return a JSON array.`,
        profile: false,
      };
  }
}

async function scrape(platform: Platform, city: string): Promise<RawEvent[]> {
  const key = process.env['TINYFISH_API_KEY'];
  if (!key) throw new Error("TinyFish API key is not configured");
  const t = target(platform, city);
  const body: Record<string, unknown> = { url: t.url, goal: t.goal };
  if (t.profile) {
    const profileId = process.env['TINYFISH_LUMA_PROFILE_ID'];
    if (profileId) {
      body['use_profile'] = true;
      body['profile_id'] = profileId;
    }
  }
  const res = await fetch("https://agent.tinyfish.ai/v1/automation/run", {
    method: "POST",
    headers: { "X-API-Key": key, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`TinyFish ${platform} ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const data = (await res.json()) as { result?: unknown; resultJson?: unknown };
  let result = data.result ?? data.resultJson;
  if (typeof result === "string") {
    try {
      result = JSON.parse(result);
    } catch {
      result = [];
    }
  }
  if (result && !Array.isArray(result) && typeof result === "object") {
    const first = Object.values(result).find(Array.isArray);
    result = first ?? [];
  }
  type Scraped = { title?: unknown; description?: unknown; start_time?: unknown; end_time?: unknown; location?: unknown; address?: unknown; source_url?: unknown; image_url?: unknown; price_tier?: unknown; is_approval_required?: unknown; rsvp_count?: unknown; host_name?: unknown; host_followers?: unknown; host_event_count?: unknown };
  return ((result as Scraped[]) ?? [])
    .filter((r) => r && r.title && r.source_url && r.start_time && !isNaN(Date.parse(String(r.start_time))))
    .map((r) => ({
      title: String(r.title),
      description: r.description ? String(r.description) : undefined,
      start_time: new Date(String(r.start_time)).toISOString(),
      end_time: r.end_time && !isNaN(Date.parse(String(r.end_time))) ? new Date(String(r.end_time)).toISOString() : undefined,
      location: r.location ? String(r.location) : undefined,
      address: r.address ? String(r.address) : undefined,
      city,
      source_platform: platform,
      source_url: String(r.source_url),
      image_url: r.image_url && /^https:\/\//i.test(String(r.image_url)) ? String(r.image_url) : undefined,
      price_tier: r.price_tier ? String(r.price_tier) : undefined,
      is_approval_required: Boolean(r.is_approval_required),
      rsvp_count: Number(r.rsvp_count) || 0,
      host_name: r.host_name ? String(r.host_name) : undefined,
      host_followers: Number(r.host_followers) || undefined,
      host_event_count: Number(r.host_event_count) || undefined,
    }));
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

type Existing = { id: string; normalized_title: string; start_time: string; additional_links: Record<string, string>; source_url: string };

export async function runIngestion(opts: { platforms: Platform[]; city: string }) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const summary: Record<string, unknown> = {};

  for (const platform of opts.platforms) {
    const { data: run } = await supabaseAdmin
      .from("ingestion_runs")
      .insert({ platform, city: opts.city })
      .select("id")
      .single();
    const runId = run?.id;
    try {
      const raw = (await scrape(platform, opts.city)).slice(0, 60);
      let kept = 0;
      let merged = 0;

      const from = new Date(Date.now() - 86400_000).toISOString();
      const { data: existingRows } = await supabaseAdmin
        .from("events")
        .select("id,normalized_title,start_time,additional_links,source_url")
        .gte("start_time", from);
      const existing = (existingRows ?? []) as Existing[];

      for (let i = 0; i < raw.length; i += 20) {
        const batch = raw.slice(i, i + 20);
        const classes = await classifyBatch(batch);
        for (const c of classes) {
          if (c.category === "Irrelevant" || c.confidence < 0.5) continue;
          const e = batch[c.index];
          if (!e) continue;
          const norm = normalizeTitle(c.normalized_title || e.title);
          const t = Date.parse(e.start_time);
          const dup = existing.find(
            (x) =>
              x.source_url === e.source_url ||
              (Math.abs(Date.parse(x.start_time) - t) <= WINDOW && similarity(x.normalized_title, norm) > 0.82),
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
          const row = {
            title: e.title,
            normalized_title: norm,
            description: e.description ?? null,
            summary: c.summary,
            why_go: c.why_go,
            tags: c.tags,
            category: c.category,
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
            rsvp_count: e.rsvp_count ?? 0,
            confidence: c.confidence,
            updated_at: new Date().toISOString(),
          };
          const { data: up } = await supabaseAdmin
            .from("events")
            .upsert(row, { onConflict: "source_url" })
            .select("id")
            .single();
          if (up) existing.push({ id: up.id, normalized_title: norm, start_time: e.start_time, additional_links: {}, source_url: e.source_url });
          kept++;
        }
      }
      await supabaseAdmin
        .from("ingestion_runs")
        .update({ status: "ok", found: raw.length, kept, merged, finished_at: new Date().toISOString() })
        .eq("id", runId!);
      summary[platform] = { found: raw.length, kept, merged };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      await supabaseAdmin
        .from("ingestion_runs")
        .update({ status: "error", error: msg.slice(0, 500), finished_at: new Date().toISOString() })
        .eq("id", runId!);
      summary[platform] = { error: msg };
      // Stop the whole run on AI credit / access problems instead of burning more calls.
      if (err instanceof GatewayError && [401, 402, 403].includes(err.status)) break;
    }
  }
  return summary;
}
