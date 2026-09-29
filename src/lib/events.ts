import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type EventRow = {
  id: string;
  title: string;
  summary: string | null;
  description: string | null;
  why_go: string[];
  tags: string[];
  category: "AI" | "Tech" | "Finance";
  start_time: string;
  end_time: string | null;
  city: string;
  venue_name: string | null;
  address: string | null;
  host_name: string | null;
  host_followers: number | null;
  host_event_count: number | null;
  primary_source: "luma" | "eventbrite" | "meetup";
  source_url: string;
  image_url: string | null;
  additional_links: Record<string, string>;
  is_approval_required: boolean;
  ticket_price: string | null;
  tickets_sold: number | null;
  tickets_remaining: number | null;
  rsvp_count: number;
  confidence: number | null;
};

export type RunRow = {
  id: string;
  platform: string;
  status: string;
  found: number;
  kept: number;
  merged: number;
  error: string | null;
  started_at: string;
  finished_at: string | null;
};

export const eventsQuery = queryOptions({
  queryKey: ["events"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("events")
      .select("*")
      .eq("city", "Singapore")
      .gte("start_time", new Date(Date.now() - 86400_000).toISOString())
      .order("start_time")
      .limit(500);
    if (error) throw error;
    return dedupeEvents((data ?? []) as unknown as EventRow[]);
  },
});

/** Display-side safety net: one card per title + Singapore date. */
export function dedupeEvents(rows: EventRow[]) {
  const seen = new Set<string>();
  return rows.filter((e) => {
    const key = `${e.title.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()}|${new Date(e.start_time).toLocaleDateString("en-CA", { timeZone: "Asia/Singapore" })}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export const runsQuery = queryOptions({
  queryKey: ["runs"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("ingestion_runs")
      .select("*")
      .order("started_at", { ascending: false })
      .limit(30);
    if (error) throw error;
    return (data ?? []) as RunRow[];
  },
});

export const SOURCE_LABEL = { luma: "Luma", eventbrite: "Eventbrite", meetup: "Meetup" } as const;
export const CATEGORY_LABEL = { AI: "Artificial Intelligence", Tech: "Tech & Engineering", Finance: "Finance & VC" } as const;
