import { createServerFn } from "@tanstack/react-start";
import { latestTimestamp } from "./analytics-version";
import { importFailureReason } from "./import-failure";

/** Bumps whenever any main or MICE import finishes — analytics polls this to stay current. */
export const getAnalyticsVersion = createServerFn({ method: "GET" }).handler(async (): Promise<string> => {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [{ data: main }, { data: mice }] = await Promise.all([
      supabaseAdmin.from("ingestion_runs").select("finished_at").not("finished_at", "is", null).order("finished_at", { ascending: false }).limit(1).maybeSingle(),
      supabaseAdmin.from("mice_ingestion_runs").select("finished_at").not("finished_at", "is", null).order("finished_at", { ascending: false }).limit(1).maybeSingle(),
    ]);
    return latestTimestamp([main?.finished_at, mice?.finished_at]);
  } catch {
    return "";
  }
});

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
        : last?.status === "error"
          ? importFailureReason(last.error)
          : last?.status === "ok" && last.error
            ? "Imported using fallback classification"
            : null,
      events: count ?? 0,
      last_success: ok?.finished_at ?? null,
    });
  }
  return out;
});

export type AiUsageDay = { day: string; calls: number; input: number; output: number };
export type AiUsageSummary = {
  days: AiUsageDay[];
  provider: string | null;
  totals: { calls: number; input: number; output: number; cost: number };
};

// gpt-5-mini list price (USD per 1M tokens).
const PRICE_IN = 0.25;
const PRICE_OUT = 2;

/** OpenAI usage by the event sorter over the last 14 days (aggregated, no raw rows). */
export const getAiUsage = createServerFn({ method: "GET" }).handler(async (): Promise<AiUsageSummary> => {
  const empty: AiUsageSummary = { days: [], provider: null, totals: { calls: 0, input: 0, output: 0, cost: 0 } };
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const since = new Date(Date.now() - 13 * 86400_000);
    since.setUTCHours(0, 0, 0, 0);
    const { data, error } = await supabaseAdmin
      .from("ingestion_runs")
      .select("started_at,ai_calls,ai_input_tokens,ai_output_tokens,ai_provider" as "*")
      .gte("started_at", since.toISOString())
      .order("started_at", { ascending: true });
    if (error) return empty;
    const rows = (data ?? []) as unknown as {
      started_at: string; ai_calls: number; ai_input_tokens: number; ai_output_tokens: number; ai_provider: string | null;
    }[];
    const map = new Map<string, AiUsageDay>();
    for (let i = 0; i < 14; i++) {
      const day = new Date(since.getTime() + i * 86400_000).toLocaleDateString("en-CA", { timeZone: "Asia/Singapore" });
      map.set(day, { day, calls: 0, input: 0, output: 0 });
    }
    let provider: string | null = null;
    for (const r of rows) {
      const day = new Date(r.started_at).toLocaleDateString("en-CA", { timeZone: "Asia/Singapore" });
      const d = map.get(day) ?? { day, calls: 0, input: 0, output: 0 };
      d.calls += r.ai_calls ?? 0;
      d.input += r.ai_input_tokens ?? 0;
      d.output += r.ai_output_tokens ?? 0;
      map.set(day, d);
      if (r.ai_provider) provider = r.ai_provider;
    }
    const days = [...map.values()].sort((a, b) => a.day.localeCompare(b.day)).slice(-14);
    const t = days.reduce((a, d) => ({ calls: a.calls + d.calls, input: a.input + d.input, output: a.output + d.output }), { calls: 0, input: 0, output: 0 });
    const onOpenAI = provider?.startsWith("openai/") ?? true;
    return { days, provider, totals: { ...t, cost: onOpenAI ? (t.input * PRICE_IN + t.output * PRICE_OUT) / 1e6 : 0 } };
  } catch {
    return empty;
  }
});
