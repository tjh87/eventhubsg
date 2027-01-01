import { beginCredits, type CreditRun } from "./credits.server";
import { DAY } from "./credit-policy";
import { venuePage } from "./structured-events.server";
import { venueStamp, suntecLinks, fillVenue } from "./venue-check.server";
import { importDateContext } from "./import-dates";
import { redactListing } from "./privacy";
import { recordChecks, type Verification } from "./provenance.server";
import { MICE_SOURCES, miceSameEvent, normalizeMiceEvents, type MiceEvent } from "./mice";
import { eventUpdate } from "./event-changes";
import { fire, collectDetails, safety, completeListing } from "./firecrawl.server";
import { publicUrl } from "./monitor.server";
import { IMPORT_RUN_STALE_MS } from "./import-budget";
import { importFailureReason } from "./import-failure";

export async function runMiceIngestion(sourceId: string) {
  const directory = MICE_SOURCES.find((s) => s.id === sourceId);
  const radar = sourceId === "radar";
  if (!directory && !radar) throw Error("Unknown source");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const runs = () => supabaseAdmin.from("mice_ingestion_runs");
  const waiting = radar ? "radar-queued" : "queued";
  const active = radar ? "radar-running" : "running";
  const since = new Date(Date.now() - IMPORT_RUN_STALE_MS).toISOString();
  // Never let an abandoned worker take the next scheduled slot. Leave the
  // finish time unknown so cleanup delays cannot distort scrape durations.
  const { error: cleanupError } = await runs()
    .update({ status: "error", error: "Import timed out", finished_at: null })
    .in("status", ["running", "radar-running"])
    .lt("started_at", since);
  if (cleanupError) console.warn("Could not close expired MICE runs");
  let query = runs().select("id,source_url,status,started_at").eq("status", waiting);
  if (directory) query = query.eq("source_url", directory.url);
  const { data: job, error: readError } = await query.order("started_at").limit(1).maybeSingle();
  if (readError) throw Error("Queue unavailable");
  if (!job) {
    if (directory) {
      const { error } = await runs().insert({
        source_url: directory.url,
        status: "skipped",
        finished_at: new Date().toISOString(),
        error: "no-queued-change",
      });
      if (error) console.warn("Could not record idle check", sourceId);
    }
    return { skipped: true };
  }
  const { data: run, error: claimError } = await runs()
    .update({ status: active, started_at: new Date().toISOString() })
    .eq("id", job.id)
    .eq("status", job.status)
    .eq("started_at", job.started_at)
    .select("id")
    .maybeSingle();
  if (claimError) throw Error("Queue claim failed");
  if (!run) return { skipped: true };
  const source = directory ?? { id: "radar", label: "SG Event Radar", url: job.source_url };
  const credits = await beginCredits(source.id);
  try {
    const prompt =
      `${importDateContext()} Extract all upcoming or ongoing MICE events (meetings, trade fairs, exhibitions, conferences, conventions) physically at Singapore EXPO, Sands Expo/Marina Bay Sands, Suntec, or another explicitly named Singapore convention/exhibition centre. Exclude shopping promotions, concerts, attractions, venue advertisements and events outside Singapore. Return an events array with title (original language and script), description, start_time, end_time, date_only, venue_name, address, source_url (event detail URL, never the generic directory), image_url (published cover), ticket_price and is_mice=true. Use only explicitly published dates, year and location. ISO dates must include timezone +08:00; use YYYY-MM-DD and date_only=true when only a date is published. Missing end time is null; for published inclusive date-only end dates return midnight +08:00 the following day. Do not invent events, prices, times or URLs. If no qualifying dated events are published return events: [].` +
      (radar
        ? " Also include explicitly dated in-person AI summits, technology conferences and hackathons anywhere in Singapore. Include country in address."
        : "");
    const { data, error } = await supabaseAdmin.from("mice_events").select("*");
    if (error) throw error;
    const existing = (data ?? []) as unknown as MiceEvent[];
    const known = new Set(
      existing.flatMap((e) => [e.source_url, ...e.source_links]).map((u) => publicUrl(u) ?? ""),
    );
    let records: unknown[] = [];
    const suntec = source.id === "suntec-1";
    const html =
      credits?.economy && directory
        ? await venuePage(directory.url, new URL(directory.url).origin)
        : undefined;
    if (html && !suntec && credits) {
      const relevant = existing.filter(
        (e) =>
          e.source_links.includes(source.url) &&
          Date.parse(e.end_time ?? e.start_time) >= Date.now() - DAY,
      );
      const stamp = venueStamp(html, source.url, relevant);
      if (stamp && credits.fresh(stamp, 14 * DAY)) {
        const { error } = await runs()
          .update({
            status: "skipped",
            error: "unchanged-listings",
            finished_at: new Date().toISOString(),
          })
          .eq("id", run.id)
          .eq("status", active);
        if (error) throw error;
        return { skipped: true, reason: "Unchanged listings" };
      }
    }
    let complete = true;
    if (!radar || !known.has(publicUrl(source.url) ?? "")) {
      let doc;
      try {
        const request = {
          url: source.url,
          ...safety,
          formats: ["markdown", { type: "json", prompt }],
          location: { country: "SG", languages: ["en"] },
          timeout: 38000,
          waitFor: 2000,
        };
        doc = (
          credits
            ? await fire("scrape", request, 43000, "POST", {
                run: credits,
                account: "mice",
                cost: 13,
              })
            : await fire("scrape", request, 43000)
        ).data;
        if (!Array.isArray(doc?.json?.events)) throw Error("Missing events");
        records = doc.json.events;
      } catch (e) {
        if (radar || !/HTTP 5\d\d/i.test(String(e))) throw e;
        complete = false;
        records = await collectDetails(source.url, known, prompt, undefined, credits);
      }
      if (doc && (suntec || (!radar && !records.length))) {
        const seen = new Set(known);
        for (const item of records)
          seen.add(publicUrl((item as { source_url?: string })?.source_url) ?? "");
        try {
          records.push(
            ...(await collectDetails(
              source.url,
              seen,
              prompt,
              suntec ? doc.metadata?.scrapeId : undefined,
              credits,
              suntec && html ? await suntecLinks(html, source.url) : undefined,
            )),
          );
        } catch (e) {
          if (!records.length) throw e;
          complete = false;
          console.warn("Incomplete directory pagination", source.id);
        }
      }
    }
    const raw = normalizeMiceEvents(records, source.url, Date.now(), radar);
    const missing = raw.find((e) => !e.address || !e.image_url || (!e.end_time && !e.date_only));
    if (missing) {
      const prior = existing.find(
        (e) =>
          e.source_url === missing.source_url &&
          Date.parse(e.start_time) === Date.parse(missing.start_time),
      );
      if (credits?.economy && prior) {
        missing.image_url ??= prior.image_url;
        missing.address ??= prior.address;
        if (!missing.date_only) missing.end_time ??= prior.end_time;
      }
      if (
        credits?.economy &&
        directory &&
        (!missing.image_url || !missing.address || (!missing.end_time && !missing.date_only))
      )
        await fillVenue(missing, directory.url);
      await completeListing(missing, credits).catch(() =>
        console.warn("Detail search unavailable"),
      );
    }
    const { kept, merged, skippedEvents, checks } = await saveMiceEvents(
      raw,
      existing,
      source.id,
      credits,
    );
    if (html && complete && !suntec && !skippedEvents) {
      const stamp = venueStamp(html, source.url, raw);
      if (stamp) credits?.remember(stamp);
    }
    const { error: finishError } = await supabaseAdmin
      .from("mice_ingestion_runs")
      .update({
        status: "ok",
        found: raw.length,
        kept,
        merged,
        finished_at: new Date().toISOString(),
      })
      .eq("id", run.id)
      .eq("status", active);
    await recordChecks(source.id, checks);
    if (finishError) console.error("MICE run status update failed", source.id);
    return {
      source: source.label,
      found: raw.length,
      kept,
      merged,
      ...(skippedEvents > 0 ? { skippedEvents } : {}),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const { error: failError } = await supabaseAdmin
      .from("mice_ingestion_runs")
      .update({
        status: "error",
        error: importFailureReason(message),
        finished_at: new Date().toISOString(),
      })
      .eq("id", run.id)
      .eq("status", active);
    if (failError) console.error("MICE run failure update failed", source.id);
    return {
      source: source.label,
      skipped: true,
      reason: importFailureReason(message),
      error: "Import failed",
    };
  } finally {
    await credits?.save();
  }
}

async function saveMiceEvents(
  raw: ReturnType<typeof normalizeMiceEvents>,
  existing: MiceEvent[],
  sourceId: string,
  credits?: CreditRun,
) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  let kept = 0;
  let merged = 0;
  let skippedEvents = 0;
  const at = new Date().toISOString();
  const checks: Verification[] = [];
  for (const original of raw) {
    const event = redactListing(original);
    try {
      const old = existing.find(
        (e) => e.source_url === event.source_url || miceSameEvent(e, event),
      );
      if (old) {
        const links = [...new Set([...old.source_links, ...event.source_links])].sort();
        const candidate = redactListing({
          ...event,
          source_url: old.source_url,
          source_links: links,
          description: event.description ?? old.description,
          image_url: event.image_url ?? old.image_url,
          address: event.address ?? old.address,
          ticket_price: event.ticket_price ?? old.ticket_price,
          end_time: event.end_time ?? old.end_time,
        });
        const update = eventUpdate(old, candidate, new Date().toISOString());
        if (update) {
          const { error } = await supabaseAdmin.from("mice_events").update(update).eq("id", old.id);
          if (error) throw error;
          if (links.length > old.source_links.length) merged++;
          Object.assign(old, update);
        }
        credits?.event("mice", old.id);
        if (old.source_url === event.source_url)
          checks.push({ id: old.id, url: event.source_url, at, method: "Firecrawl Scrape" });
      } else {
        const { data: inserted, error } = await supabaseAdmin
          .from("mice_events")
          .upsert(event, { onConflict: "source_url" })
          .select("*")
          .single();
        if (error) throw error;
        if (inserted) {
          credits?.event("mice", inserted.id);
          existing.push(inserted as unknown as MiceEvent);
          checks.push({ id: inserted.id, url: event.source_url, at, method: "Firecrawl Scrape" });
        }
      }
      kept++;
    } catch {
      skippedEvents++;
      console.error("MICE event write skipped", sourceId);
    }
  }

  return { kept, merged, skippedEvents, checks };
}
