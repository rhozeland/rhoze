import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { supabase } from "@/integrations/supabase/client";
import { sessionDb } from "@/book/session-db";
import { geocodeAddress } from "@/book/geocode";
import { Button } from "@/components/ui/button";
import type { Hours, Spot } from "@/book/content-day";
import { CONTENT_DAY_BUCKET, mediaObjectPath, signMediaUrls } from "@/book/media";
import { addSessionTiles } from "@/book/map-tiles";
import "@/book/book.css";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default function SpotEditor({
  spot, hours, preview, onSaved,
}: {
  spot?: Spot;
  hours: Hours[];
  preview?: boolean;
  onSaved: (message: string) => void;
}) {
  const [name, setName] = useState(spot?.name || "");
  const [neighbourhood, setNeighbourhood] = useState(spot?.neighbourhood || "Toronto");
  const [address, setAddress] = useState(spot?.address || "");
  const [vibe, setVibe] = useState(spot?.vibe || "");
  const [hoursNote, setHoursNote] = useState(spot?.hours_note || "");
  const [rate, setRate] = useState(String((spot?.room_rate_cents ?? 4000) / 100));
  const [photos, setPhotos] = useState((spot?.photos || []).join("\n"));
  const [previews, setPreviews] = useState<string[]>([]);
  const [lat, setLat] = useState<number | null>(spot?.lat ?? null);
  const [lng, setLng] = useState<number | null>(spot?.lng ?? null);
  const [active, setActive] = useState(spot?.active ?? true);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [week, setWeek] = useState(() => weekFrom(hours, spot?.id));

  const placePin = async () => {
    setBusy(true);
    setNote("");
    try {
      const hit = await geocodeAddress(address);
      if (!hit) { setNote("No pin found. Drag a pin on the map, or try a fuller address."); return; }
      setLat(hit.lat);
      setLng(hit.lng);
      setNote(`Pin placed at ${hit.label}. Drag it if the door is a little off.`);
    } catch {
      setNote("The map lookup did not answer. Drag the pin yourself.");
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    const lines = photos.split("\n").map((line) => line.trim()).filter(Boolean);
    void signMediaUrls(lines).then((urls) => setPreviews(urls.filter(Boolean)));
  }, [photos]);

  const upload = async (files: FileList | null) => {
    if (!files?.length || preview) return;
    const paths: string[] = [];
    for (const file of Array.from(files)) {
      const path = `${spot?.id || "new"}/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "")}`;
      const { error } = await supabase.storage.from(CONTENT_DAY_BUCKET).upload(path, file, { upsert: true });
      if (error) { setNote(error.message); return; }
      paths.push(path);
    }
    setPhotos((cur) => [cur, ...paths].filter(Boolean).join("\n"));
  };

  const save = async () => {
    if (preview) { onSaved("Catalog edits save after the migration is applied."); return; }
    if (!name.trim()) { setNote("Add a partner name."); return; }
    setBusy(true);
    const photoList = photos.split("\n").map((line) => line.trim()).filter(Boolean).map((line) => mediaObjectPath(line) || line);
    const patch = {
      name: name.trim(),
      neighbourhood: neighbourhood.trim() || "Toronto",
      address: address.trim(),
      address_placeholder: !address.trim(),
      vibe: vibe.trim(),
      hours_note: hoursNote.trim(),
      lat, lng,
      pin_approximate: lat == null,
      room_rate_cents: Math.round(Number(rate || 40) * 100),
      rate_placeholder: false,
      photos: photoList,
      photos_placeholder: photoList.length === 0,
      active,
    };
    let id = spot?.id;
    if (id) {
      const { error } = await sessionDb.from("content_day_spots").update(patch).eq("id", id);
      if (error) { setBusy(false); setNote(error.message); return; }
    } else {
      const slug = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "partner";
      const { data, error } = await sessionDb.from("content_day_spots").insert({ ...patch, slug, sort_order: 50 }).select("*").maybeSingle();
      if (error || !data) { setBusy(false); setNote(error?.message || "The spot did not save."); return; }
      id = (data as Spot).id;
    }
    await sessionDb.from("content_day_hours").delete().eq("owner_kind", "spot").eq("owner_id", id);
    const rows = week.filter((row) => row.open).map((row) => ({
      owner_kind: "spot", owner_id: id, weekday: row.weekday, start_time: row.start, end_time: row.end, example: false,
    }));
    if (rows.length) await sessionDb.from("content_day_hours").insert(rows);
    setBusy(false);
    onSaved(spot ? "Spot saved." : "Partner added. Activate it when the pin and photos look right.");
  };

  return (
    <form className="rounded-lg border p-4 space-y-3" onSubmit={(e) => { e.preventDefault(); void save(); }}>
      <h2 className="font-semibold">{spot ? spot.name : "Add a partner space"}</h2>
      <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Partner name" className="w-full rounded border px-2 py-2" />
      <input value={neighbourhood} onChange={(e) => setNeighbourhood(e.target.value)} placeholder="Neighbourhood" className="w-full rounded border px-2 py-2" />
      <div className="flex flex-wrap gap-2">
        <input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Paste the full address" className="min-w-[220px] flex-1 rounded border px-2 py-2" />
        <Button type="button" variant="outline" disabled={busy} onClick={() => void placePin()}>Place pin</Button>
      </div>
      <PinMap lat={lat} lng={lng} onMove={(nextLat, nextLng) => { setLat(nextLat); setLng(nextLng); }} />
      <p className="text-sm opacity-70">{lat != null && lng != null ? `${lat.toFixed(5)}, ${lng.toFixed(5)}` : "Paste an address and place the pin. Drag to correct it."}</p>
      <textarea value={vibe} onChange={(e) => setVibe(e.target.value)} placeholder="Description" className="w-full rounded border px-2 py-2" rows={3} />
      <textarea value={hoursNote} onChange={(e) => setHoursNote(e.target.value)} placeholder="Hours note shown to clients" className="w-full rounded border px-2 py-2" rows={2} />
      <div className="grid gap-2">
        {week.map((row, index) => (
          <label key={row.weekday} className="flex flex-wrap items-center gap-2 text-sm">
            <input type="checkbox" checked={row.open} onChange={(e) => setWeek((cur) => cur.map((item, i) => i === index ? { ...item, open: e.target.checked } : item))} />
            {WEEKDAYS[row.weekday]}
            <input type="time" value={row.start} onChange={(e) => setWeek((cur) => cur.map((item, i) => i === index ? { ...item, start: e.target.value } : item))} />
            <input type="time" value={row.end} onChange={(e) => setWeek((cur) => cur.map((item, i) => i === index ? { ...item, end: e.target.value } : item))} />
          </label>
        ))}
      </div>
      <label className="block text-sm">Room rate, CAD per hour
        <input value={rate} onChange={(e) => setRate(e.target.value)} className="mt-1 w-32 rounded border px-2 py-2" />
      </label>
      <textarea value={photos} onChange={(e) => setPhotos(e.target.value)} placeholder="Photo paths or URLs, one per line" className="w-full rounded border px-2 py-2" rows={3} />
      {previews.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {previews.map((src) => <img key={src} src={src} alt="" className="h-16 w-16 rounded object-cover" />)}
        </div>
      )}
      <input type="file" accept="image/*" multiple onChange={(e) => void upload(e.target.files)} />
      <label><input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} /> Active on the booking map</label>
      {note && <p role="status">{note}</p>}
      <Button type="submit" disabled={busy}>{busy ? "Saving" : "Save spot"}</Button>
    </form>
  );
}

function weekFrom(hours: Hours[], spotId?: string) {
  return WEEKDAYS.map((_, weekday) => {
    const row = hours.find((item) => item.owner_kind === "spot" && item.owner_id === spotId && item.weekday === weekday);
    return { weekday, open: Boolean(row) || (!spotId && weekday >= 1 && weekday <= 5), start: row?.start_time || "10:00", end: row?.end_time || "18:00" };
  });
}

function PinMap({ lat, lng, onMove }: { lat: number | null; lng: number | null; onMove: (lat: number, lng: number) => void }) {
  const host = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const moveRef = useRef(onMove);
  moveRef.current = onMove;

  useEffect(() => {
    if (!host.current || mapRef.current) return;
    const map = L.map(host.current, { scrollWheelZoom: false }).setView([lat ?? 43.6532, lng ?? -79.3832], lat != null ? 15 : 11);
    addSessionTiles(map);
    map.on("click", (event: L.LeafletMouseEvent) => moveRef.current(event.latlng.lat, event.latlng.lng));
    mapRef.current = map;
    setTimeout(() => map.invalidateSize(), 80);
    return () => { map.remove(); mapRef.current = null; markerRef.current = null; };
    // Map mounts once. Later pin moves are handled below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || lat == null || lng == null) return;
    if (!markerRef.current) {
      const marker = L.marker([lat, lng], { draggable: true, title: "Partner pin" }).addTo(map);
      marker.on("dragend", () => {
        const point = marker.getLatLng();
        moveRef.current(point.lat, point.lng);
      });
      markerRef.current = marker;
    } else {
      markerRef.current.setLatLng([lat, lng]);
    }
    map.setView([lat, lng], Math.max(map.getZoom(), 15));
  }, [lat, lng, onMove]);

  return <div ref={host} className="rz-admin-map" role="application" aria-label="Partner pin map" />;
}
