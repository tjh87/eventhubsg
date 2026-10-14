import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import { generateIcs, type IcsEvent } from "@/lib/ics.server";

// Last good feed kept in memory so a backend hiccup still serves a valid calendar.
let lastGood: { key: string; body: string } | null = null;

const CATEGORIES = ["AI", "Tech", "Finance"];
const SOURCES = ["luma", "eventbrite", "meetup"];

export const Route = createFileRoute("/api/public/calendar/feed.ics")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const categories = (url.searchParams.get("category") ?? "")
          .split(",")
          .filter((value) => CATEGORIES.includes(value));
        const sources = (url.searchParams.get("source") ?? "")
          .split(",")
          .filter((value) => SOURCES.includes(value));
        const cacheKey = url.search;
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
          const body = generateIcs(filtered as IcsEvent[]);
          lastGood = { key: cacheKey, body };
          return new Response(body, { headers });
        } catch (err) {
          console.error("ics feed error", err);
          const body = lastGood?.key === cacheKey ? lastGood.body : generateIcs([]);
          return new Response(body, { headers });
        }
      },
    },
  },
});
