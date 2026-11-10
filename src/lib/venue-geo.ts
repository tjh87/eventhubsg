import type { VenueCluster } from "./analytics";

export type LatLng = { lat: number; lng: number };

/** Approximate centre of each venue district. */
export const CLUSTER_CENTRES: Record<VenueCluster, LatLng> = {
  one_north: { lat: 1.2995, lng: 103.7875 },
  downtown: { lat: 1.2805, lng: 103.851 },
  city_hall: { lat: 1.2963, lng: 103.8555 },
  kent_ridge: { lat: 1.2905, lng: 103.7805 },
  east: { lat: 1.3345, lng: 103.958 },
  other: { lat: 1.3521, lng: 103.8198 },
};

/** Well-known venues with fixed positions; anything else sits near its district centre. */
const LANDMARKS: [RegExp, LatLng][] = [
  [/singapore\s*expo|expo drive/i, { lat: 1.3352, lng: 103.9617 }],
  [/marina\s*bay\s*sands|sands\s*expo/i, { lat: 1.2834, lng: 103.8607 }],
  [/suntec/i, { lat: 1.2937, lng: 103.8572 }],
  [/lorong ai/i, { lat: 1.2997, lng: 103.7871 }],
  [/launchpad|ayer rajah/i, { lat: 1.2971, lng: 103.7872 }],
  [/fusionopolis/i, { lat: 1.2988, lng: 103.7876 }],
  [/biopolis/i, { lat: 1.3036, lng: 103.7915 }],
  [/google developer space|pasir panjang/i, { lat: 1.2764, lng: 103.7994 }],
  [/capital square|aws office/i, { lat: 1.2836, lng: 103.8495 }],
  [/raffles place/i, { lat: 1.2841, lng: 103.8515 }],
  [/smu|singapore management university/i, { lat: 1.2966, lng: 103.8497 }],
  [/national design centre/i, { lat: 1.2993, lng: 103.8541 }],
  [/national university of singapore|\bnus\b/i, { lat: 1.2966, lng: 103.7764 }],
  [/science park/i, { lat: 1.2911, lng: 103.7871 }],
  [/changi/i, { lat: 1.3644, lng: 103.9915 }],
];

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Stable map position for a venue: landmark match first, else a fixed offset around its district centre. */
export function venuePosition(venueKey: string, raw: string, cluster: VenueCluster): { pos: LatLng; approximate: boolean } {
  const hit = LANDMARKS.find(([re]) => re.test(raw));
  if (hit) return { pos: hit[1], approximate: false };
  const c = CLUSTER_CENTRES[cluster];
  const h = hash(venueKey);
  const spread = cluster === "other" ? 0.06 : 0.006;
  const angle = (h % 360) * (Math.PI / 180);
  const r = spread * (0.35 + ((h >>> 9) % 100) / 154);
  return { pos: { lat: c.lat + Math.sin(angle) * r, lng: c.lng + Math.cos(angle) * r }, approximate: true };
}
