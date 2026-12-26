import { MICE_SOURCES, miceSameEvent, normalizeMiceEvents, type MiceEvent } from "./mice";
import { eventUpdate } from "./event-changes";
import { fetchImport } from "./import-fetch.server";
import { retryImport } from "./import-retry.server";
import { IMPORT_RUN_STALE_MS, importAttemptTimeout } from "./import-budget";
import { importFailureReason } from "./import-failure";

export async function runMiceIngestion(sourceId: string) {
  const source = MICE_SOURCES.find((s) => s.id === sourceId);
  if (!source) throw new Error("Unknown MICE source");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: busy, error: busyError } = await supabaseAdmin.from("mice_ingestion_runs").select("id").eq("source_url", source.url).eq("status", "running").gte("started_at", new Date(Date.now() - IMPORT_RUN_STALE_MS).toISOString()).limit(1);
  if (busyError) return { source: source.label, error: "Import status temporarily unavailable" };
  if (busy?.length) return { source: source.label, skipped: true };
  const { data: run, error: runError } = await supabaseAdmin.from("mice_ingestion_runs").insert({ source_url: source.url }).select("id").single();
  if (runError || !run) return { source: source.label, error: "Unable to start import" };
  try {
    const directKey = process.env["FIRECRAWL_DIRECT_API_KEY"];
    const connectionKey = process.env["FIRECRAWL_API_KEY_1"] ?? process.env["FIRECRAWL_API_KEY"];
    const lovableKey = process.env["LOVABLE_API_KEY"];
    if (!directKey && (!connectionKey || !lovableKey)) throw new Error("Firecrawl is not configured");
    const headers = new Headers({ "Content-Type": "application/json" });
    if (directKey) headers.set("Authorization", `Bearer ${directKey}`);
    else if (connectionKey && lovableKey) { headers.set("Authorization", `Bearer ${lovableKey}`); headers.set("X-Connection-Api-Key", connectionKey); }
    const scrape = (remainingMs: number, attempt: number) => {
      const attemptTimeoutMs = importAttemptTimeout(remainingMs);
      // Lower waitFor on retries so slow JS-heavy sources have more budget to finish extraction.
      const waitFor = attempt === 0 ? 3000 : 1000;
      const firecrawlTimeout = Math.max(1000, attemptTimeoutMs - 2000);
      return fetchImport(directKey ? "https://api.firecrawl.dev/v2/scrape" : "https://connector-gateway.lovable.dev/firecrawl/v2/scrape", {
        method: "POST", headers, signal: AbortSignal.timeout(attemptTimeoutMs),
        body: JSON.stringify({ url: source.url, location: { country: "SG", languages: ["en"] }, onlyMainContent: true, waitFor, timeout: firecrawlTimeout,
          formats: [{ type: "json", prompt: `Today is ${new Date().toISOString().slice(0, 10)}. Extract all upcoming or ongoing MICE events (meetings, trade fairs, exhibitions, conferences, conventions) physically at Singapore EXPO, Sands Expo/Marina Bay Sands, Suntec, or another explicitly named Singapore convention/exhibition centre. Exclude shopping promotions, concerts, attractions, venue advertisements and events outside Singapore. Return an events array with title, description, start_time, end_time, date_only, venue_name, address, source_url (event detail URL, never the generic directory), image_url (published cover), ticket_price and is_mice=true. Use only explicitly published dates, year and location. Never change a past year into the current or next year. ISO dates must include timezone +08:00; use YYYY-MM-DD and date_only=true when only a date is published. Missing end time is null; for published inclusive date-only end dates return midnight +08:00 the following day. Do not invent events, prices, times or URLs. If no qualifying dated events are published return events: [].` }] }),
      });
    };
    const response = await retryImport(scrape);
    if (!response.ok) {
      const detail = await response.text();
      console.error(`MICE scrape failed [${response.status}]`, source.id, detail.slice(0, 1000));
      throw new Error(`Firecrawl returned HTTP ${response.status}`);
    }
    const payload = await response.json() as { success?: boolean; data?: { json?: unknown }; json?: unknown };
    if (payload.success === false) throw new Error("Firecrawl reported an unsuccessful scrape");
    const raw = normalizeMiceEvents(payload.data?.json ?? payload.json, source.url, Date.now());
    const { data, error } = await supabaseAdmin.from("mice_events").select("*");
    if (error) throw error;
    const existing = (data ?? []) as unknown as MiceEvent[];
    let kept = 0; let merged = 0; let skippedEvents = 0;
    for (const event of raw) {
      try {
        const old = existing.find((e) => e.source_url === event.source_url || miceSameEvent(e, event));
        if (old) {
          const links = [...new Set([...old.source_links, ...event.source_links])].sort();
          const candidate = { ...event, source_url: old.source_url, source_links: links,
            description: event.description ?? old.description, image_url: event.image_url ?? old.image_url,
            address: event.address ?? old.address, ticket_price: event.ticket_price ?? old.ticket_price, end_time: event.end_time ?? old.end_time };
          const update = eventUpdate(old, candidate, new Date().toISOString());
          if (update) {
            const { error } = await supabaseAdmin.from("mice_events").update(update).eq("id", old.id);
            if (error) throw error;
            if (links.length > old.source_links.length) merged++;
            Object.assign(old, update);
          }
        } else {
          const { data: inserted, error } = await supabaseAdmin.from("mice_events").upsert(event, { onConflict: "source_url" }).select("*").single();
          if (error) throw error;
          if (inserted) existing.push(inserted as unknown as MiceEvent);
        }
        kept++;
      } catch (eventError) {
        skippedEvents++;
        console.error("MICE event write skipped", source.id, event.source_url, eventError instanceof Error ? eventError.message : String(eventError));
      }
    }
    const { error: finishError } = await supabaseAdmin.from("mice_ingestion_runs").update({ status: "ok", found: raw.length, kept, merged, finished_at: new Date().toISOString() }).eq("id", run.id);
    if (finishError) console.error("MICE run status update failed", source.id, finishError.message);
    return { source: source.label, found: raw.length, kept, merged, ...(skippedEvents > 0 ? { skippedEvents } : {}) };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const { error: failError } = await supabaseAdmin.from("mice_ingestion_runs").update({ status: "error", error: message.slice(0, 500), finished_at: new Date().toISOString() }).eq("id", run.id);
    if (failError) console.error("MICE run failure update failed", source.id, failError.message);
    return { source: source.label, skipped: true, reason: importFailureReason(message), error: "Import failed" };
  }
}
