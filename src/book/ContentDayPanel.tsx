import { useEffect, useState } from "react";
import { sessionDb } from "./session-db";
import { cad, readDemoBooking, writeDemoBooking, type DemoBooking } from "./content-day";
import "./book.css";

type Booking = DemoBooking & { release_id?: string };

export default function ContentDayPanel({ releaseId, preview, onPay }: { releaseId: string; preview?: boolean; onPay?: () => void }) {
  const [booking, setBooking] = useState<Booking | null>(null);
  const [link, setLink] = useState("");

  useEffect(() => {
    if (preview) { setBooking(readDemoBooking()); return; }
    void sessionDb.rpc("content_day_for_release", { p_release: releaseId }).then(({ data }) => {
      if (data) setBooking(data as Booking);
    });
  }, [releaseId, preview]);

  if (!booking) return null;
  const when = new Date(booking.slot_start).toLocaleString("en-CA", { timeZone: "America/Toronto", weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

  const save = (next: Booking) => {
    setBooking(next);
    if (preview) { writeDemoBooking(next); return; }
    void sessionDb.rpc("content_day_save_prep", { p_booking: booking.id, p_prep: next.prep, p_links: next.reference_links });
  };

  const payDemo = () => {
    const next = { ...booking, status: "confirmed" as const };
    save(next);
  };

  return (
    <section className="rz-book-panel" aria-label="Content session">
      <p className="rz-book-kicker">Content session</p>
      <h2>{booking.package_name} at {booking.spot_name}</h2>
      {booking.location_address && <p>{booking.location_address}</p>}
      <p>{when} Toronto · {booking.creator_name}</p>
      <p>Status: {label(booking.status)}</p>
      <p>{cad(booking.price_cents)} total · {cad(booking.deposit_cents)} deposit</p>
      {booking.price_note && <p>{booking.price_note}</p>}
      {booking.status === "deposit_due" && (
        <div>
          <p>Approved. Pay the deposit to confirm the date.</p>
          {preview ? <button type="button" className="rz-pill" onClick={payDemo}>Pay deposit in test mode</button> : <button type="button" className="rz-pill" onClick={onPay}>Pay the deposit</button>}
        </div>
      )}
      {booking.status === "declined" && <p>{booking.decline_note || "Rhozeland could not take this day."}</p>}
      <h3>Prep checklist</h3>
      <ul>
        {(booking.prep || []).map((item) => (
          <li key={item.id}>
            <label>
              <input type="checkbox" checked={item.done} onChange={() => save({ ...booking, prep: booking.prep.map((row) => row.id === item.id ? { ...row, done: !row.done } : row) })} />
              {item.label}
            </label>
          </li>
        ))}
      </ul>
      <h3>References</h3>
      <form onSubmit={(e) => { e.preventDefault(); if (!link.trim()) return; save({ ...booking, reference_links: [...(booking.reference_links || []), link.trim()] }); setLink(""); }}>
        <input value={link} onChange={(e) => setLink(e.target.value)} placeholder="Moodboard or reference link" />
        <button type="submit">Add link</button>
      </form>
      <ul>{(booking.reference_links || []).map((href) => <li key={href}><a href={href}>{href}</a></li>)}</ul>
      <p>Delivered files land in Files after the shoot.</p>
    </section>
  );
}

function label(status: string) {
  if (status === "requested") return "Waiting for approval";
  if (status === "deposit_due") return "Approved, deposit due";
  if (status === "confirmed") return "Confirmed";
  if (status === "declined") return "Declined";
  return status;
}
