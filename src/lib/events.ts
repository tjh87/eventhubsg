import { titleKey } from "./event-identity";
import { sgDay } from "./time-horizon";
import { redactListing } from "@/lib/privacy";
import { queryOptions } from "@tanstack/react-query";
import { catalog } from "@/lib/public-catalog";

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
  created_at: string;
  updated_at: string | null;
};

export const eventsQuery = queryOptions({
  queryKey: ["events"],
  queryFn: async () => {
    const { data, error } = await catalog()
      .from("events")
      .select("*")
      .eq("city", "Singapore")
      .gte("start_time", new Date(Date.now() - 86400_000).toISOString())
      .order("start_time")
      .limit(500);
    if (error) throw error;
    return dedupeEvents((data ?? []).map(redactListing) as unknown as EventRow[]);
  },
});

/** Display-side safety net: one card per title + Singapore date. */
export function dedupeEvents(rows: EventRow[]) {
  const seen = new Set<string>();
  return rows.filter((e) => {
    const title = titleKey(e.title);
    if (!title || !Number.isFinite(Date.parse(e.start_time))) return true;
    const key = `${title}|${sgDay(e.start_time)}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export const SOURCE_LABEL = { luma: "Luma", eventbrite: "Eventbrite", meetup: "Meetup", mice: "MICE" } as const;
export const CATEGORY_LABEL = {
  AI: "Artificial Intelligence",
  Tech: "Tech & Engineering",
  Finance: "Finance & VC",
} as const;
