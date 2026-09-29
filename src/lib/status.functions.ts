import { createServerFn } from "@tanstack/react-start";

export type SourceStatus = {
  platform: "luma" | "eventbrite" | "meetup";
  status: string;
  started_at: string | null;
  finished_at: string | null;
  found: number;
  kept: number;
  merged: number;
  error: string | null;
  events: number;
  last_success: string | null;
};

/** Public, sanitized scrape health — raw run rows stay private. */
export const getScrapeStatus = createServerFn({ method: "GET" }).handler(async () => {
  const platforms = ["luma", "eventbrite", "meetup"] as const;
  const out: SourceStatus[] = [];
  let supabaseAdmin: Awaited<typeof import("@/integrations/supabase/client.server")>["supabaseAdmin"];
  try {
    ({ supabaseAdmin } = await import("@/integrations/supabase/client.server"));
  } catch (error) {
    console.error("scrape status client unavailable", error);
    return platforms.map((platform) => ({
      platform,
      status: "unavailable",
      started_at: null,
      finished_at: null,
      found: 0,
      kept: 0,
      merged: 0,
      error: "Status temporarily unavailable",
      events: 0,
      last_success: null,
    } satisfies SourceStatus));
  }
  for (const platform of platforms) {
    const [{ data: last, error: lastError }, { data: ok, error: okError }, { count, error: countError }] = await Promise.all([
      supabaseAdmin.from("ingestion_runs").select("status,started_at,finished_at,found,kept,merged,error").eq("platform", platform).order("started_at", { ascending: false }).limit(1).maybeSingle(),
      supabaseAdmin.from("ingestion_runs").select("finished_at").eq("platform", platform).eq("status", "ok").order("started_at", { ascending: false }).limit(1).maybeSingle(),
      supabaseAdmin.from("events").select("id", { count: "exact", head: true }).eq("city", "Singapore").eq("primary_source", platform).gte("start_time", new Date().toISOString()),
    ]);
    if (lastError || okError || countError) {
      console.error("scrape status query unavailable", { platform });
    }
    out.push({
      platform,
      status: lastError || okError || countError ? "unavailable" : (last?.status ?? "idle"),
      started_at: last?.started_at ?? null,
      finished_at: last?.finished_at ?? null,
      found: last?.found ?? 0,
      kept: last?.kept ?? 0,
      merged: last?.merged ?? 0,
      error: lastError || okError || countError
        ? "Status temporarily unavailable"
        : last?.error
          ? String(last.error).replace(/https?:\/\/\S+/g, "").slice(0, 160)
          : null,
      events: count ?? 0,
      last_success: ok?.finished_at ?? null,
    });
  }
  return out;
});
