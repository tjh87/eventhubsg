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
        const category = url.searchParams.get("category");
        const city = url.searchParams.get("city");
        const source = url.searchParams.get("source");
        const key = url.search;
        const headers = {
          "Content-Type": "text/calendar; charset=utf-8",
          "Content-Disposition": 'inline; filename="highsignal-events.ics"',
          "Cache-Control": "no-cache, no-store, must-revalidate",
        };
        try {
          const key = process.env['SUPABASE_PUBLISHABLE_KEY']!;
          const supabase = createClient(process.env['SUPABASE_URL']!, key, {
            auth: { persistSession: false, autoRefreshToken: false },
            global: {
              // Publishable keys are opaque, not JWTs: send as apikey only.
              fetch: (input, init) => {
                const h = new Headers(init?.headers);
                h.delete("Authorization");
                h.set("apikey", key);
                return fetch(input, { ...init, headers: h });
              },
            },
          });
          let q = supabase
            .from("events")
            .select("id,title,summary,why_go,start_time,end_time,city,venue_name,address,source_url,category,updated_at")
            .eq("city", "Singapore")
            .gte("start_time", new Date(Date.now() - 7 * 86400_000).toISOString())
            .order("start_time")
            .limit(1000);
          if (category && CATEGORIES.includes(category)) q = q.eq("category", category);
          if (city) q = q.eq("city", city.slice(0, 80));
          if (source && SOURCES.includes(source)) q = q.eq("primary_source", source);
          const { data, error } = await q;
          if (error) throw error;
          const body = generateIcs((data ?? []) as IcsEvent[]);
          lastGood = { key, body };
          return new Response(body, { headers });
        } catch (err) {
          console.error("ics feed error", err);
          const body = lastGood?.key === key ? lastGood.body : generateIcs([]);
          return new Response(body, { headers });
        }
      },
    },
  },
});
