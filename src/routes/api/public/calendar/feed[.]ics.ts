import { redactListing } from "@/lib/privacy";
import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import { generateIcs, type IcsEvent } from "@/lib/ics.server";

// Keep a bounded set of recent feeds so one subscription cannot displace all others.
const MAX_CACHED_FEEDS = 12;
const lastGood = new Map<string, string>();

const CATEGORIES = ["AI", "Tech", "Finance"];
const SOURCES = ["luma", "eventbrite", "meetup"];

export const Route = createFileRoute("/api/public/calendar/feed.ics")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const requestedCategories = new Set((url.searchParams.get("category") ?? "").split(","));
        const requestedSources = new Set((url.searchParams.get("source") ?? "").split(","));
        const categories = CATEGORIES.filter((value) => requestedCategories.has(value));
        const sources = SOURCES.filter((value) => requestedSources.has(value));
        const cacheKey = `${categories.join(",")}:${sources.join(",")}`;
        const headers = {
          "Content-Type": "text/calendar; charset=utf-8",
          "Content-Disposition": 'inline; filename="event-hub-sg-events.ics"',
          "Cache-Control": "no-cache, no-store, must-revalidate",
        };
        try {
          const apiKey = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
          const supabase = createClient(process.env["SUPABASE_URL"]!, apiKey, {
            auth: { persistSession: false, autoRefreshToken: false },
            global: {
              // Publishable keys are opaque, not JWTs: send as apikey only.
              fetch: (input, init) => {
                const h = new Headers(init?.headers);
                h.delete("Authorization");
                h.set("apikey", apiKey);
                return fetch(input, { ...init, headers: h });
              },
            },
          });
          let q = supabase
            .from("events")
            .select(
              "id,title,summary,why_go,start_time,end_time,city,venue_name,address,source_url,category,primary_source,additional_links,updated_at",
            )
            .eq("city", "Singapore")
            .gte("start_time", new Date(Date.now() - 7 * 86400_000).toISOString())
            .order("start_time")
            .limit(1000);
          if (categories.length) q = q.in("category", categories);
          const { data, error } = await q;
          if (error) throw error;
          const filtered = sources.length
            ? (data ?? []).filter((event) =>
                sources.some(
                  (source) =>
                    event.primary_source === source ||
                    Boolean((event.additional_links as Record<string, string> | null)?.[source]),
                ),
              )
            : (data ?? []);
          const body = generateIcs(filtered.map(redactListing) as IcsEvent[]);
          lastGood.delete(cacheKey);
          lastGood.set(cacheKey, body);
          if (lastGood.size > MAX_CACHED_FEEDS) {
            const oldest = lastGood.keys().next().value;
            if (oldest !== undefined) lastGood.delete(oldest);
          }
          return new Response(body, { headers });
        } catch {
          console.error("ICS feed unavailable");
          const body = lastGood.get(cacheKey) ?? generateIcs([]);
          return new Response(body, { headers });
        }
      },
    },
  },
});
