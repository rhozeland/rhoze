// Native call booking for a project. Busy times come from existing bookings.
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { calendarReady } from "./calendar-ready";
import { callDays, fmtDay, fmtSlot, fmtTime, slotsForDay } from "./call-slots";

type CallRow = { booking_id: string; slot_start: string; meet_url: string | null; status: string };

export default function ProjectBooking({ releaseId, preview = false, empty = false, onRequest }: { releaseId: string; preview?: boolean; empty?: boolean; onRequest?: () => void }) {
  const days = useMemo(() => callDays(), []);
  const [day, setDay] = useState(days[0] || "");
  const [busy, setBusy] = useState<string[]>([]);
  const [slot, setSlot] = useState("");
  // Preview can show a sample booking. Live projects start with no call on file.
  const [booked, setBooked] = useState<CallRow | null>(preview && !empty ? { booking_id: "preview", slot_start: "2026-12-30T15:00:00.000Z", meet_url: null, status: "confirmed" } : null);
  const [note, setNote] = useState("");
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(!preview);
  const [ready, setReady] = useState<boolean | null>(null);

  useEffect(() => {
    calendarReady().then(setReady);
    if (preview) return;
    Promise.all([
      supabase.rpc("list_busy_slots"),
      (supabase.rpc as (fn: string, args: object) => Promise<{ data: CallRow[] | null }>)("rz_project_calls", { p_release: releaseId }),
    ]).then(([busyRows, calls]) => {
      setBusy((busyRows.data || []).map((b: { slot_start: string }) => b.slot_start));
      setBooked((calls.data || [])[0] || null);
      setLoading(false);
    }).catch(() => {
      setErr("Open times could not load. Refresh and try again.");
      setLoading(false);
    });
  }, [releaseId, preview]);

  const slots = day ? slotsForDay(day, busy) : [];
  // Keep a time selected so Book is a real action, not a dead gray pill.
  useEffect(() => {
    if (!slots.length) { setSlot(""); return; }
    setSlot((cur) => slots.some((s) => s.toISOString() === cur) ? cur : slots[0].toISOString());
  }, [day, busy.join("|")]);

  const book = async () => {
    if (preview) { setNote("Preview only. A real booking is saved on the project."); return; }
    if (!slot) { setErr("Pick a time."); return; }
    setErr("");
    const bookedCall = await supabase.rpc("book_project_call", { _release_id: releaseId, _slot_start: slot, _pay_with_credits: false });
    if (bookedCall.error) { setErr(bookedCall.error.message || "That time did not book."); return; }
    // Calendar sync is optional. The booking stays even when the invite cannot be sent.
    await supabase.functions.invoke("google-calendar-book", { body: { release_id: releaseId, booking_id: bookedCall.data } }).catch(() => null);
    const { data } = await (supabase.rpc as (fn: string, args: object) => Promise<{ data: CallRow[] | null }>)("rz_project_calls", { p_release: releaseId });
    setBooked((data || [])[0] || { booking_id: "local", slot_start: slot, meet_url: null, status: "confirmed" });
    setNote("Call booked. Rhozeland can see the same time.");
  };

  const request = () => {
    if (preview) { setNote("Preview only. A real request goes to Rhozeland."); return; }
    onRequest?.();
  };

  return (
    <section className="rz-book-card" aria-label="Book a call">
      <h2>Book a call</h2>
      <p>Pick a 20-minute time with Rhozeland. Taken times stay hidden.</p>
      {/* Calendar only adds the Meet link. The client can still pick a time without it. */}
      {ready === false && <p>The booking is saved. Rhozeland will send the join details.</p>}
      {loading && <div className="rz-skel-card" aria-label="Loading open times"><p>Loading open times.</p></div>}
      {booked && (
        <article className="rz-note rz-booked">
          <p><b>Call booked</b> · {fmtSlot(new Date(booked.slot_start))}</p>
          {booked.meet_url ? <a href={booked.meet_url} target="_blank" rel="noreferrer">Open the Meet link</a> : <p>Rhozeland will send the join details.</p>}
        </article>
      )}
      {/* After a booking, the picker is clearly for another day. */}
      <p className="rz-book-label">{booked ? "Another day" : "Day"}</p>
      {/* Days wrap, so a phone never clips the next date. */}
      <div className="rz-book-chips rz-book-days">{days.slice(0, 10).map((k) => (
        <button type="button" key={k} aria-pressed={day === k} onClick={() => { setDay(k); setSlot(""); }}>{fmtDay(k)}</button>
      ))}</div>
      <p className="rz-book-label">Time, Toronto</p>
      <div className="rz-book-chips">{slots.map((s) => {
        const iso = s.toISOString();
        return <button type="button" key={iso} aria-pressed={slot === iso} onClick={() => setSlot(iso)}>{fmtTime(s)}</button>;
      })}</div>
      {slots.length === 0 && !loading && (
        <div className="rz-book-empty">
          <h2>No open times this day</h2>
          <p>Pick another day, or ask Rhozeland for a time.</p>
        </div>
      )}
      <button type="button" className="rz-pill" onClick={book} disabled={!slot}>Book this call</button>
      {!slot && !loading && <button type="button" className="rz-pill rz-pill--glass" onClick={request}>Request a call</button>}
      {note && <p className="rz-banner">{note}</p>}
      {err && <p className="rz-banner" role="alert">{err}</p>}
    </section>
  );
}
