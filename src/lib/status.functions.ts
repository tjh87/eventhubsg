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
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const platforms = ["luma", "eventbrite", "meetup"] as const;
  const out: SourceStatus[] = [];
  for (const platform of platforms) {
    const [{ data: last }, { data: ok }, { count }] = await Promise.all([
      supabaseAdmin.from("ingestion_runs").select("status,started_at,finished_at,found,kept,merged,error").eq("platform", platform).order("started_at", { ascending: false }).limit(1).maybeSingle(),
      supabaseAdmin.from("ingestion_runs").select("finished_at").eq("platform", platform).eq("status", "ok").order("started_at", { ascending: false }).limit(1).maybeSingle(),
      supabaseAdmin.from("events").select("id", { count: "exact", head: true }).eq("city", "Singapore").eq("primary_source", platform).gte("start_time", new Date().toISOString()),
    ]);
    out.push({
      platform,
      status: last?.status ?? "idle",
      started_at: last?.started_at ?? null,
      finished_at: last?.finished_at ?? null,
      found: last?.found ?? 0,
      kept: last?.kept ?? 0,
      merged: last?.merged ?? 0,
      error: last?.error ? String(last.error).replace(/https?:\/\/\S+/g, "").slice(0, 160) : null,
      events: count ?? 0,
      last_success: ok?.finished_at ?? null,
    });
  }
  return out;
});
