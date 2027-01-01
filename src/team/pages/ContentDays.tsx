import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { sessionDb } from "@/book/session-db";
import { Button } from "@/components/ui/button";
import { loadCatalog } from "@/book/catalog";
import { cad, readDemoBooking, writeDemoBooking, type Catalog } from "@/book/content-day";
import SpotEditor from "./SpotEditor";

type Booking = {
  id: string;
  status: string;
  client_name: string;
  client_email: string;
  slot_start: string;
  price_cents: number;
  deposit_cents: number;
  notes: string;
  location_address?: string;
  on_location?: boolean;
  extra_ids: string[];
  release_id: string | null;
  spot_id: string | null;
  creator_id: string;
  package_id: string;
  breakdown: { label: string; cents: number }[];
};

type SpaceRequest = {
  id: string;
  space_name: string;
  contact_name: string;
  contact_email: string;
  address: string;
  neighbourhood: string;
  description: string;
  hours_note: string;
  status: string;
};

type PartnerRow = {
  spot_id: string;
  name: string;
  week_hours: number;
  week_cents: number;
  month_hours: number;
  month_cents: number;
  total_hours: number;
  total_cents: number;
  upcoming_hours: number;
  upcoming_cents: number;
};

export default function ContentDays() {
  const preview = import.meta.env.DEV && typeof window !== "undefined" && (window.location.hash.includes("preview=1") || new URLSearchParams(location.search).get("demo") === "1");
  const [tab, setTab] = useState<"queue" | "spaces" | "partners" | "catalog">("queue");
  const [rows, setRows] = useState<Booking[]>([]);
  const [spaces, setSpaces] = useState<SpaceRequest[]>([]);
  const [partners, setPartners] = useState<PartnerRow[]>([]);
  const [open, setOpen] = useState<Booking | null>(null);
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [price, setPrice] = useState("");
  const [deposit, setDeposit] = useState("");
  const [note, setNote] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    const next = await loadCatalog(true);
    setCatalog(next);
    if (preview) {
      const demo = readDemoBooking();
      setRows(demo ? [demo as unknown as Booking] : []);
      setSpaces([]);
      setPartners(next.spots.map((spot) => ({
        spot_id: spot.id, name: spot.name, week_hours: 0, week_cents: 0, month_hours: 0, month_cents: 0,
        total_hours: 0, total_cents: 0, upcoming_hours: 0, upcoming_cents: 0,
      })));
      return;
    }
    const { data, error } = await sessionDb.from("content_day_bookings").select("*").order("created_at", { ascending: false });
    if (error) setMessage(error.message);
    setRows((data || []) as Booking[]);
    const requests = await sessionDb.from("content_day_space_requests").select("*").order("created_at", { ascending: false });
    if (!requests.error) setSpaces((requests.data || []) as SpaceRequest[]);
    const revenue = await sessionDb.rpc("content_day_partner_revenue");
    if (!revenue.error) setPartners((revenue.data || []) as PartnerRow[]);
  }, [preview]);

  useEffect(() => { void load(); }, [preview, load]);

  const review = (row: Booking) => {
    setOpen(row);
    setPrice(String(row.price_cents / 100));
    setDeposit(String(row.deposit_cents / 100));
    setNote("");
  };

  const decide = async (approve: boolean) => {
    if (!open) return;
    if (preview) {
      const demo = readDemoBooking();
      if (demo) writeDemoBooking({ ...demo, status: approve ? "deposit_due" : "declined", decline_note: note, price_cents: Math.round(Number(price) * 100), deposit_cents: Math.round(Number(deposit) * 100) });
      setMessage(approve ? "Approved in the local demo. The client can pay the deposit in the workspace." : "Declined in the local demo.");
      setOpen(null);
      void load();
      return;
    }
    await sessionDb.rpc("content_day_adjust", {
      p_booking: open.id,
      p_price_cents: Math.round(Number(price) * 100),
      p_deposit_cents: Math.round(Number(deposit) * 100),
      p_extra_ids: open.extra_ids,
      p_note: note || "Price confirmed at approval.",
    });
    const { data, error } = await supabase.functions.invoke("content-day-approve", { body: { booking_id: open.id, approve, note } });
    if (error || data?.error) { setMessage(data?.error || error?.message || "That decision did not save."); return; }
    setMessage(approve ? "Approved. The client was notified and can pay the deposit." : "Declined.");
    setOpen(null);
    void load();
  };

  const reviewSpace = async (id: string, approve: boolean) => {
    if (preview) { setMessage("Space requests save after the migration is applied."); return; }
    const { error } = await sessionDb.rpc("content_day_review_space", { p_id: id, p_approve: approve, p_note: "" });
    setMessage(error ? error.message : approve ? "Approved as an inactive spot. Place the pin, add photos, then activate it." : "Declined.");
    void load();
  };

  const savePackage = async (id: string, patch: Record<string, unknown>) => {
    if (preview) { setMessage("Catalog edits save after the migration is applied."); return; }
    const { error } = await sessionDb.from("content_day_packages").update(patch).eq("id", id);
    setMessage(error ? error.message : "Package saved.");
    void load();
  };

  const saveExtra = async (id: string, priceCents: number) => {
    if (preview) return;
    await sessionDb.from("content_day_extras").update({ price_cents: priceCents }).eq("id", id);
    void load();
  };

  const saveDeposit = async (percent: number) => {
    if (preview) return;
    await sessionDb.from("content_day_settings").update({ deposit_percent: percent }).eq("id", 1);
    void load();
  };

  return (
    <div className="space-y-5 text-[#231F20] dark:text-[#F4F6F7]">
      <header>
        <h1 className="text-3xl font-semibold">Content sessions</h1>
        <p className="mt-1 text-sm opacity-70">Review requests, confirm the price, add partner spaces, and see room revenue owed to each partner.</p>
      </header>
      <div className="flex flex-wrap gap-2">
        <Button variant={tab === "queue" ? "default" : "outline"} onClick={() => setTab("queue")}>Review queue</Button>
        <Button variant={tab === "spaces" ? "default" : "outline"} onClick={() => setTab("spaces")}>Space requests</Button>
        <Button variant={tab === "partners" ? "default" : "outline"} onClick={() => setTab("partners")}>Partner revenue</Button>
        <Button variant={tab === "catalog" ? "default" : "outline"} onClick={() => setTab("catalog")}>Catalog</Button>
      </div>
      {message && <p role="status">{message}</p>}
      {tab === "queue" && (
        <div className="space-y-3">
          {rows.length === 0 && <p>No content session requests yet.</p>}
          {rows.map((row) => (
            <article key={row.id} className="rounded-lg border border-[#231F20]/15 p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold">{row.client_name || "Client"}</h2>
                  <p className="text-sm">{row.client_email}</p>
                  <p className="text-sm">{new Date(row.slot_start).toLocaleString("en-CA", { timeZone: "America/Toronto" })} · {cad(row.price_cents)} · {row.status}</p>
                </div>
                <Button onClick={() => review(row)}>Preview</Button>
              </div>
            </article>
          ))}
        </div>
      )}
      {open && (
        <section className="rounded-lg border border-[#231F20]/20 p-4 space-y-3">
          <h2 className="text-xl font-semibold">Request preview</h2>
          <p>{open.client_name} · {open.client_email}</p>
          <p>{new Date(open.slot_start).toLocaleString("en-CA", { timeZone: "America/Toronto" })} Toronto</p>
          <p>{open.on_location ? `Your space · ${open.location_address || "Address to confirm"}` : "Partner space"}</p>
          <p>{open.notes || "No notes."}</p>
          <ul>{(open.breakdown || []).map((line) => <li key={line.label}>{line.label}: {cad(line.cents)}</li>)}</ul>
          <label className="block text-sm">Price, CAD<input className="mt-1 w-full rounded border px-2 py-2" value={price} onChange={(e) => setPrice(e.target.value)} /></label>
          <label className="block text-sm">Deposit, CAD<input className="mt-1 w-full rounded border px-2 py-2" value={deposit} onChange={(e) => setDeposit(e.target.value)} /></label>
          <label className="block text-sm">Note to the client<input className="mt-1 w-full rounded border px-2 py-2" value={note} onChange={(e) => setNote(e.target.value)} /></label>
          <div className="flex gap-2">
            <Button onClick={() => void decide(true)}>Approve</Button>
            <Button variant="outline" onClick={() => void decide(false)}>Decline</Button>
            <Button variant="ghost" onClick={() => setOpen(null)}>Close</Button>
          </div>
        </section>
      )}
      {tab === "spaces" && (
        <div className="space-y-3">
          {spaces.filter((row) => row.status === "pending").length === 0 && <p>No space requests waiting.</p>}
          {spaces.map((row) => (
            <article key={row.id} className="rounded-lg border p-4 space-y-2">
              <h2 className="font-semibold">{row.space_name}</h2>
              <p className="text-sm">{row.contact_name} · {row.contact_email}</p>
              <p className="text-sm">{row.address || "No address yet"} · {row.neighbourhood}</p>
              <p className="text-sm">{row.description}</p>
              <p className="text-sm opacity-70">{row.hours_note}</p>
              <p className="text-sm">Status: {row.status}</p>
              {row.status === "pending" && (
                <div className="flex gap-2">
                  <Button onClick={() => void reviewSpace(row.id, true)}>Approve as inactive spot</Button>
                  <Button variant="outline" onClick={() => void reviewSpace(row.id, false)}>Decline</Button>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
      {tab === "partners" && (
        <div className="space-y-3">
          <p className="text-sm opacity-70">Internal only. Partners do not log in yet. Amounts are the studio-room add-on owed to each partner.</p>
          {partners.length === 0 && <p>No partner spots yet.</p>}
          {partners.map((row) => (
            <article key={row.spot_id} className="rounded-lg border p-4">
              <h2 className="font-semibold">{row.name}</h2>
              <p className="text-sm">Upcoming: {row.upcoming_hours} hrs · {cad(row.upcoming_cents)}</p>
              <p className="text-sm">This week: {row.week_hours} hrs · {cad(row.week_cents)}</p>
              <p className="text-sm">This month: {row.month_hours} hrs · {cad(row.month_cents)}</p>
              <p className="text-sm">All booked: {row.total_hours} hrs · {cad(row.total_cents)}</p>
            </article>
          ))}
        </div>
      )}
      {tab === "catalog" && catalog && (
        <div className="space-y-6">
          <label className="block text-sm">Deposit percent
            <input className="mt-1 w-32 rounded border px-2 py-2" defaultValue={catalog.deposit_percent} onBlur={(e) => void saveDeposit(Number(e.target.value))} />
          </label>
          <SpotEditor hours={catalog.hours} preview={preview} onSaved={(text) => { setMessage(text); void load(); }} />
          {catalog.spots.map((spot) => (
            <SpotEditor key={spot.id} spot={spot} hours={catalog.hours} preview={preview} onSaved={(text) => { setMessage(text); void load(); }} />
          ))}
          {catalog.packages.map((pack) => (
            <form key={pack.id} className="rounded-lg border p-4 space-y-2" onSubmit={(e) => {
              e.preventDefault();
              const form = new FormData(e.currentTarget);
              void savePackage(pack.id, {
                name: String(form.get("name") || ""),
                hours: Number(form.get("hours")),
                price_cents: Math.round(Number(form.get("price")) * 100),
                price_placeholder: form.get("placeholder") === "on",
                room_included: form.get("room") === "on",
                deliverables: String(form.get("deliverables") || "").split("\n").map((line) => line.trim()).filter(Boolean),
              });
            }}>
              <h2 className="font-semibold">{pack.name}</h2>
              <input name="name" defaultValue={pack.name} className="w-full rounded border px-2 py-2" />
              <input name="hours" defaultValue={pack.hours} className="w-full rounded border px-2 py-2" />
              <input name="price" defaultValue={pack.price_cents / 100} className="w-full rounded border px-2 py-2" />
              <textarea name="deliverables" defaultValue={(pack.deliverables || []).join("\n")} className="w-full rounded border px-2 py-2" />
              <label><input name="room" type="checkbox" defaultChecked={pack.room_included} /> Room fee included</label>
              <label><input name="placeholder" type="checkbox" defaultChecked={pack.price_placeholder} /> Placeholder price</label>
              <Button type="submit">Save package</Button>
            </form>
          ))}
          <label className="block text-sm">HST percent
            <input className="mt-1 w-32 rounded border px-2 py-2" defaultValue={catalog.hst_percent} onBlur={(e) => { if (!preview) void sessionDb.from("content_day_settings").update({ hst_percent: Number(e.target.value) }).eq("id", 1); }} />
          </label>
          {catalog.extras.filter((extra) => extra.pricing !== "included").map((extra) => (
            <label key={extra.id} className="flex flex-wrap items-center gap-2 text-sm">
              {extra.name}
              {extra.pricing === "percent" ? (
                <input className="w-28 rounded border px-2 py-1" defaultValue={extra.percent ?? 25} onBlur={(e) => { if (!preview) void sessionDb.from("content_day_extras").update({ percent: Number(e.target.value) }).eq("id", extra.id); }} />
              ) : (
                <input className="w-28 rounded border px-2 py-1" defaultValue={extra.price_cents / 100} onBlur={(e) => void saveExtra(extra.id, Math.round(Number(e.target.value) * 100))} />
              )}
              {extra.pricing === "reel" && (
                <input className="w-28 rounded border px-2 py-1" defaultValue={(extra.later_price_cents ?? 6000) / 100} onBlur={(e) => { if (!preview) void sessionDb.from("content_day_extras").update({ later_price_cents: Math.round(Number(e.target.value) * 100) }).eq("id", extra.id); }} />
              )}
            </label>
          ))}
        </div>
      )}
    </div>
  );
}
