import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import { generateIcs, type IcsEvent } from "@/lib/ics.server";

const EMPTY = generateIcs([], "HighSignal · My Confirmed Events");

export const Route = createFileRoute("/api/public/calendar/confirmed.ics")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const headers = {
          "Content-Type": "text/calendar; charset=utf-8",
          "Content-Disposition": 'inline; filename="highsignal-confirmed.ics"',
          "Cache-Control": "private, no-cache, no-store, must-revalidate",
          "Referrer-Policy": "no-referrer",
        };
        const token = new URL(request.url).searchParams.get("token");
        if (!token || !zUuid(token)) return new Response(EMPTY, { status: 404, headers });
        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const tokenRow = await supabaseAdmin
            .from("calendar_feed_tokens")
            .select("user_id")
            .eq("token", token)
            .maybeSingle();
          if (tokenRow.error || !tokenRow.data) return new Response(EMPTY, { status: 404, headers });
          const attendance = await supabaseAdmin
            .from("event_attendance")
            .select("events(id,title,summary,why_go,start_time,end_time,city,venue_name,address,source_url,category,updated_at)")
            .eq("user_id", tokenRow.data.user_id)
            .eq("status", "confirmed");
          if (attendance.error) throw attendance.error;
          const events = (attendance.data ?? [])
            .map((row) => row.events)
            .filter((event): event is NonNullable<typeof event> => Boolean(event));
          return new Response(generateIcs(events as IcsEvent[], "HighSignal · My Confirmed Events"), { headers });
        } catch (error) {
          console.error("confirmed ics feed error", error);
          return new Response(EMPTY, { status: 503, headers });
        }
      },
    },
  },
});

function zUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}