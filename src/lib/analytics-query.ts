import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { EventRow } from "./events";
import { combineAnalyticsArchive } from "./analytics-archive";
import type { MiceEvent } from "./mice";

/** Read the complete retained archive, not the upcoming feed's capped subset. */
export const analyticsQuery = queryOptions({
  queryKey: ["analytics", "Singapore", "with-mice"], staleTime: 60_000,
  queryFn: async () => {
    const rows: EventRow[] = [];
    for (let offset = 0; ; offset += 1000) {
      const { data, error } = await supabase.from("events").select("*").eq("city", "Singapore")
        .order("id").range(offset, offset + 999);
      if (error) throw error;
      rows.push(...(data ?? []) as unknown as EventRow[]);
      if (!data || data.length < 1000) break;
    }
    const mice: MiceEvent[] = [];
    for (let offset = 0; ; offset += 1000) {
      const { data, error } = await supabase.from("mice_events").select("*").order("id").range(offset, offset + 999);
      if (error) throw error;
      mice.push(...(data ?? []) as unknown as MiceEvent[]);
      if (!data || data.length < 1000) break;
    }
    return combineAnalyticsArchive(rows, mice);
  },
});