import { redactListing } from "@/lib/privacy";
import { queryOptions } from "@tanstack/react-query";
import { catalog } from "@/lib/public-catalog";
import type { MiceEvent } from "./mice";
export const miceQuery = queryOptions({
  queryKey: ["mice-events"], staleTime: 60_000,
  queryFn: async (): Promise<MiceEvent[]> => {
    const rows: MiceEvent[] = [];
    for (let offset = 0; ; offset += 1000) {
      const { data, error } = await catalog().from("mice_events").select("*").order("start_time").order("id").range(offset, offset + 999);
      if (error) throw error;
      rows.push(...(data ?? []).map(redactListing) as unknown as MiceEvent[]);
      if (!data || data.length < 1000) return rows;
    }
  },
});