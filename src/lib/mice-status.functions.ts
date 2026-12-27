import { createServerFn } from "@tanstack/react-start";
import { MICE_SOURCES } from "./mice";
import { sourceHealth, type SourceRun } from "./source-health";

export const getMiceStatus = createServerFn({ method: "GET" }).handler(async () => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const now = Date.now();
  const rows: SourceRun[] = [];
  for (let from = 0; ; from += 500) {
    const { data, error } = await supabaseAdmin
      .from("mice_ingestion_runs")
      .select("source_url,status,started_at,finished_at,found,kept,merged,error")
      .in(
        "source_url",
        MICE_SOURCES.map((s) => s.url),
      )
      .gte("started_at", new Date(now - 90 * 86400000).toISOString())
      .order("started_at", { ascending: false })
      .order("id")
      .range(from, from + 499);
    if (error) throw new Error("MICE import status temporarily unavailable");
    rows.push(...data);
    if (data.length < 500) break;
  }
  return sourceHealth(rows, now);
});
