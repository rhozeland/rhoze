import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { TORONTO_PIN, type Spot } from "./content-day";
import { addSessionTiles } from "./map-tiles";

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char] || char));
}

function pinHtml(spot: Spot, selected: boolean) {
  const photo = spot.photos[0] ? `<img src="${escapeHtml(spot.photos[0])}" alt="" />` : `<i>${escapeHtml(spot.name.slice(0, 1))}</i>`;
  return `<button type="button" class="rz-map-pin${selected ? " is-on" : ""}">${photo}<span>${escapeHtml(spot.name)}</span></button>`;
}

export default function SpotMap({
  spots, selectedId, onLocation, reduce, onSelect, onPickLocation,
}: {
  spots: Spot[];
  selectedId: string;
  onLocation: boolean;
  reduce: boolean;
  onSelect: (id: string) => void;
  onPickLocation: () => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markers = useRef<L.Marker[]>([]);
  const selectRef = useRef(onSelect);
  const locationRef = useRef(onPickLocation);
  selectRef.current = onSelect;
  locationRef.current = onPickLocation;

  useEffect(() => {
    if (!host.current || mapRef.current) return;
    const map = L.map(host.current, {
      scrollWheelZoom: true,
      zoomControl: false,
      attributionControl: true,
      zoomAnimation: false,
      fadeAnimation: false,
    }).setView([43.72, -79.42], 10);
    addSessionTiles(map);
    L.control.zoom({ position: "bottomleft" }).addTo(map);
    mapRef.current = map;
    const resize = () => map.invalidateSize();
    window.addEventListener("resize", resize);
    const timer = window.setTimeout(resize, 60);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("resize", resize);
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    markers.current.forEach((marker) => marker.remove());
    markers.current = [];
    const bounds: L.LatLngExpression[] = [];
    for (const spot of spots) {
      if (spot.lat == null || spot.lng == null) continue;
      const icon = L.divIcon({
        className: "rz-map-pin-wrap",
        html: pinHtml(spot, !onLocation && spot.id === selectedId),
        iconSize: [132, 58],
        iconAnchor: [66, 58],
      });
      const marker = L.marker([spot.lat, spot.lng], { icon, title: spot.name, keyboard: true }).addTo(map);
      marker.on("click", () => selectRef.current(spot.id));
      markers.current.push(marker);
      bounds.push([spot.lat, spot.lng]);
    }
    const home = L.divIcon({
      className: "rz-map-pin-wrap",
      html: `<button type="button" class="rz-map-pin is-home${onLocation ? " is-on" : ""}"><i aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg></i><span>Your space</span></button>`,
      iconSize: [132, 58],
      iconAnchor: [66, 58],
    });
    const homeMarker = L.marker([TORONTO_PIN.lat, TORONTO_PIN.lng], { icon: home, title: "On location / your space", keyboard: true }).addTo(map);
    homeMarker.on("click", () => locationRef.current());
    markers.current.push(homeMarker);
    bounds.push([TORONTO_PIN.lat, TORONTO_PIN.lng]);

    const chosen = onLocation ? TORONTO_PIN : spots.find((spot) => spot.id === selectedId);
    if (chosen && "lat" in chosen && chosen.lat != null && chosen.lng != null && (selectedId || onLocation)) {
      map.flyTo([chosen.lat, chosen.lng], 13, { duration: reduce ? 0 : 0.85 });
    } else if (bounds.length) {
      const mobile = window.matchMedia("(max-width: 820px)").matches;
      map.fitBounds(L.latLngBounds(bounds), {
        animate: !reduce,
        paddingTopLeft: mobile ? [28, 330] : [360, 110],
        paddingBottomRight: mobile ? [28, 150] : [80, 120],
      });
    }
  }, [spots, selectedId, onLocation, reduce]);

  return <div ref={host} className="rz-session-map" role="application" aria-label="Partner studio map" />;
}
