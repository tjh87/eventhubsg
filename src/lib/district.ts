import type { VenueCluster } from "./analytics";
import { nearestMrt } from "./singapore-discovery";

export const districtNames: Record<VenueCluster, string> = {
  one_north: "one-north",
  downtown: "Downtown",
  city_hall: "City Hall",
  east: "East",
  kent_ridge: "Kent Ridge",
  other: "Other locations",
};
const hubs: Record<VenueCluster, string[]> = {
  one_north: ["one-north", "Buona Vista"],
  downtown: ["Raffles Place", "Bayfront"],
  city_hall: ["City Hall", "Promenade"],
  east: ["Expo", "Changi Airport"],
  kent_ridge: ["Kent Ridge", "Haw Par Villa"],
  other: [],
};
export function districtSummary(
  id: VenueCluster,
  rows: ReadonlyArray<{ cluster: VenueCluster; key: string; e: Parameters<typeof nearestMrt>[0] }>,
) {
  const events = rows.filter((r) => r.cluster === id);
  const venues = new Set(events.map((r) => r.key));
  const stations = new Map<string, Set<string>>();
  for (const { e, key } of events) {
    for (const label of nearestMrt(e)?.split(" / ") ?? []) {
      const name = label.replace(/ MRT$/, "");
      const served = stations.get(name) ?? new Set<string>();
      served.add(key);
      stations.set(name, served);
    }
  }
  const ranked = [...stations]
    .sort((a, b) => b[1].size - a[1].size || a[0].localeCompare(b[0]))
    .map(([name]) => name);
  return {
    name: districtNames[id],
    count: events.length,
    venues: venues.size,
    stations: ranked.length ? ranked : hubs[id],
    areaOnly: !ranked.length,
  };
}
