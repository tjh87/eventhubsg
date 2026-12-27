import { createServerFn } from "@tanstack/react-start";
import { MICE_SOURCES } from "./mice";
import { importFailureReason } from "./import-failure";
import { IMPORT_RUN_STALE_MS } from "./import-budget";
export const getMiceStatus = createServerFn({ method: "GET" }).handler(async () => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.from("mice_ingestion_runs").select("source_url,status,started_at,finished_at,found,kept,merged,error").order("started_at", { ascending: false }).limit(200);
  if (error) throw new Error("MICE import status temporarily unavailable");
  return MICE_SOURCES.filter(s=>s.id!=="suntec-2").map((source) => {
    const run = data?.find((r) => r.source_url === source.url);
    const stale = run?.status === "running" && Date.parse(run.started_at) < Date.now() - IMPORT_RUN_STALE_MS;
    return { ...source, status: stale ? "timed out" : run?.status ?? "idle", finished_at: run?.finished_at ?? null, found: run?.found ?? 0, kept: run?.kept ?? 0, error: stale ? importFailureReason("timed out") : run?.status === "error" ? importFailureReason(run.error) : null };
  });
});