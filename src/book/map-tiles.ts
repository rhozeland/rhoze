import L from "leaflet";

// CARTO Positron and Dark Matter now watermark "API KEY REQUIRED".
// Esri's light and dark gray canvases are the free muted basemap, with labels on a second layer.
const ESRI = "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas";
const ATTRIBUTION = "Tiles &copy; Esri &mdash; Esri, DeLorme, NAVTEQ, and the GIS user community";

export function addSessionTiles(map: L.Map) {
  const dark = typeof document !== "undefined" && document.documentElement.classList.contains("dark");
  const tone = dark ? "Dark" : "Light";
  const base = L.tileLayer(`${ESRI}/World_${tone}_Gray_Base/MapServer/tile/{z}/{y}/{x}`, {
    attribution: ATTRIBUTION,
    maxZoom: 16,
  }).addTo(map);
  L.tileLayer(`${ESRI}/World_${tone}_Gray_Reference/MapServer/tile/{z}/{y}/{x}`, {
    attribution: "",
    maxZoom: 16,
    pane: "overlayPane",
  }).addTo(map);
  return base;
}
