import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { Spot } from "./content-day";
import { addSessionTiles } from "./map-tiles";

export default function SpotMap({
  spots, selectedId, onSelect,
}: {
  spots: Spot[];
  selectedId: string;
  onSelect: (id: string) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markers = useRef<Record<string, L.Marker>>({});

  useEffect(() => {
    if (!host.current || mapRef.current) return;
    const map = L.map(host.current, { scrollWheelZoom: false, zoomControl: true }).setView([43.6532, -79.3832], 12);
    addSessionTiles(map);
    mapRef.current = map;
    const resize = () => map.invalidateSize();
    window.addEventListener("resize", resize);
    setTimeout(resize, 80);
    return () => {
      window.removeEventListener("resize", resize);
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    Object.values(markers.current).forEach((marker) => marker.remove());
    markers.current = {};
    const bounds: L.LatLngExpression[] = [];
    for (const spot of spots) {
      if (spot.lat == null || spot.lng == null) continue;
      const selected = spot.id === selectedId;
      const icon = L.divIcon({
        className: `rz-book-pin${selected ? " is-on" : ""}`,
        html: `<span>${spot.name}</span>`,
        iconSize: [88, 32],
        iconAnchor: [44, 32],
      });
      const marker = L.marker([spot.lat, spot.lng], { icon, title: spot.name }).addTo(map);
      marker.on("click", () => onSelect(spot.id));
      markers.current[spot.id] = marker;
      bounds.push([spot.lat, spot.lng]);
    }
    if (bounds.length) map.fitBounds(L.latLngBounds(bounds).pad(0.35));
    const chosen = spots.find((spot) => spot.id === selectedId);
    if (chosen?.lat != null && chosen.lng != null) map.panTo([chosen.lat, chosen.lng]);
  }, [spots, selectedId, onSelect]);

  return <div ref={host} className="rz-book-map" role="application" aria-label="Partner studio map" />;
}
