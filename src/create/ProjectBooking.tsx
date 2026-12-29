// Native call booking for a project. Busy times come from existing bookings.
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { calendarReady, scheduleUrl } from "./calendar-ready";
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
  const schedule = scheduleUrl();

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
    const { error } = await supabase.rpc("book_project_call", { _release_id: releaseId, _slot_start: slot, _pay_with_credits: false });
    if (error) { setErr(error.message || "That time did not book."); return; }
    // Calendar sync is optional. The booking stays even when the invite cannot be sent.
    await supabase.functions.invoke("google-calendar-book", { body: { release_id: releaseId } }).catch(() => null);
    const { data } = await (supabase.rpc as (fn: string, args: object) => Promise<{ data: CallRow[] | null }>)("rz_project_calls", { p_release: releaseId });
    setBooked((data || [])[0] || { booking_id: "local", slot_start: slot, meet_url: null, status: "confirmed" });
    setNote("Call booked. Rhozeland can see the same time.");
  };

  const request = () => {
    if (preview) { setNote("Preview only. A real request goes to Rhozeland."); return; }
    onRequest?.();
  };

  // No calendar means no native picker. The client gets the schedule page or a request path.
  if (ready === false) {
    return (
      <section className="rz-book-card" aria-label="Book a call">
        <h2>Book a call</h2>
        <p>Ask Rhozeland for a 20-minute call.</p>
        {booked && (
          <article className="rz-note rz-booked">
            <p><b>Call booked</b> · {fmtSlot(new Date(booked.slot_start))}</p>
            {booked.meet_url ? <a href={booked.meet_url} target="_blank" rel="noreferrer">Open the Meet link</a> : <p>Rhozeland will send the join details.</p>}
          </article>
        )}
        {schedule ? (
          <iframe title="Rhozeland appointment schedule" src={schedule} style={{ width: "100%", minHeight: 520, border: 0, borderRadius: 18 }} />
        ) : (
          <button type="button" className="rz-pill" onClick={request}>Request a call</button>
        )}
        {note && <p className="rz-banner">{note}</p>}
      </section>
    );
  }

  return (
    <section className="rz-book-card" aria-label="Book a call">
      <h2>Book a call</h2>
      <p>Pick a 20-minute time with Rhozeland. Taken times stay hidden.</p>
      {(loading || ready === null) && <div className="rz-skel-card" aria-label="Loading open times"><p>Loading open times.</p></div>}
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
      {slots.length === 0 && !loading && ready && (
        <div className="rz-book-empty">
          <h2>No open times this day</h2>
          <p>Pick another day, or come back after a booked slot frees up.</p>
        </div>
      )}
      <button type="button" className="rz-pill" onClick={book} disabled={!slot}>Book this call</button>
      {note && <p className="rz-banner">{note}</p>}
      {err && <p className="rz-banner" role="alert">{err}</p>}
    </section>
  );
}
