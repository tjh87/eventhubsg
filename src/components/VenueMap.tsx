import { useEffect, useRef } from "react";
import "leaflet/dist/leaflet.css";
import type { Map as LMap, LayerGroup } from "leaflet";
import { CLUSTER_CENTRES, type LatLng } from "@/lib/venue-geo";
import type { VenueCluster } from "@/lib/analytics";
import { externalEventHref } from "@/lib/event-urls";

export type MapVenue = { key: string; label: string; cluster: VenueCluster; pos: LatLng; approximate: boolean; count: number; color: string;
  events: { id: string; title: string; when: string; href: string; external: boolean }[] };
export type MapDistrict = { id: VenueCluster; label: string; count: number };

function venuePopup(venue: MapVenue): HTMLElement {
  const popup = document.createElement("div");
  popup.className = "map-pop";
  const title = document.createElement("strong");
  title.textContent = venue.label;
  popup.append(title);
  if (venue.approximate) {
    const hint = document.createElement("em");
    hint.textContent = "Approximate spot in district";
    popup.append(hint);
  }
  const list = document.createElement("ul");
  for (const event of venue.events.slice(0, 8)) {
    const item = document.createElement("li");
    const href = event.external ? externalEventHref(event.href) : `/events/${encodeURIComponent(event.id)}`;
    if (href) {
      const link = document.createElement("a");
      link.href = href;
      if (event.external) {
        link.target = "_blank";
        link.rel = "noopener noreferrer";
      }
      link.textContent = event.title;
      item.append(link);
    } else {
      item.append(document.createTextNode(event.title));
    }
    const when = document.createElement("span");
    when.textContent = event.when;
    item.append(when);
    list.append(item);
  }
  popup.append(list);
  if (venue.events.length > 8) {
    const more = document.createElement("p");
    more.className = "map-more";
    more.textContent = `+${venue.events.length - 8} more`;
    popup.append(more);
  }
  return popup;
}

export default function VenueMap({ venues, districts, focus, onDistrict }: { venues: MapVenue[]; districts: MapDistrict[]; focus: VenueCluster | null; onDistrict: (id: VenueCluster) => void }) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<LMap | null>(null);
  const layer = useRef<LayerGroup | null>(null);
  const lib = useRef<typeof import("leaflet") | null>(null);
  const draw = useRef<() => void>(() => {});
  const lastView = useRef("");
  const onDistrictRef = useRef(onDistrict);
  onDistrictRef.current = onDistrict;

  draw.current = () => {
    const L = lib.current; const m = map.current; const g = layer.current;
    if (!L || !m || !g) return;
    g.clearLayers();
    const grouped = !focus && m.getZoom() < 14;
    if (grouped) {
      for (const d of districts) {
        if (!d.count) continue;
        const size = Math.round(30 + Math.min(d.count, 60) * 0.6);
        const icon = L.divIcon({ className: "", iconSize: [size, size], html: `<div class="map-district" style="width:${size}px;height:${size}px"><b>${d.count}</b></div>` });
        L.marker(CLUSTER_CENTRES[d.id], { icon, title: `${d.label}: ${d.count} event${d.count === 1 ? "" : "s"}` }).on("click", () => onDistrictRef.current(d.id)).addTo(g);
      }
      return;
    }
    for (const v of venues) {
      const icon = L.divIcon({ className: "", iconSize: [26, 26], iconAnchor: [13, 13], html: `<div class="map-pin" style="--pin:${v.color}">${v.count}</div>` });
      L.marker(v.pos, { icon, title: v.label }).bindPopup(() => venuePopup(v), { maxWidth: 280 }).addTo(g);
    }
  };

  useEffect(() => {
    let cancelled = false;
    void import("leaflet").then((mod) => {
      const L = (mod as unknown as { default?: typeof import("leaflet") }).default ?? mod;
      if (cancelled || !el.current) return;
      lib.current = L;
      const m = L.map(el.current, { zoomControl: true }).setView([1.315, 103.84], 12);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap contributors" }).addTo(m);
      layer.current = L.layerGroup().addTo(m);
      m.on("zoomend", () => draw.current());
      map.current = m;
      draw.current();
    });
    return () => { cancelled = true; map.current?.remove(); map.current = null; };
  }, []);

  useEffect(() => {
    const m = map.current; const L = lib.current;
    if (m && L) {
      // A clock tick without listing changes must leave pan, zoom and venue popups intact.
      const view = JSON.stringify([focus, districts, venues]);
      if (lastView.current === view) return;
      lastView.current = view;
      const pts = focus ? venues.map((v) => v.pos) : [];
      if (pts.length) {
        const size=m.getSize();
        const bottom=Math.min(230,Math.round(size.y*.48));
        m.fitBounds(L.latLngBounds(pts.map((p) => [p.lat, p.lng] as [number, number])).pad(0.2),
          {maxZoom:16,paddingTopLeft:[32,32],paddingBottomRight:[32,bottom]});
      }
      else if (!focus) m.setView([1.315, 103.84], 12);
      else m.setView(CLUSTER_CENTRES[focus], 14);
    }
    draw.current();
  }, [venues, districts, focus]);

  return <div ref={el} className="h-full w-full" />;
}
