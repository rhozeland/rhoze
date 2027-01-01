import L from "leaflet";

// Carto light tiles now watermark "API KEY REQUIRED", so partner maps use OSM.de.
export function addSessionTiles(map: L.Map) {
  return L.tileLayer("https://tile.openstreetmap.de/{z}/{x}/{y}.png", {
    attribution: "&copy; OpenStreetMap",
    maxZoom: 18,
  }).addTo(map);
}
