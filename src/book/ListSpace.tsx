import { useState } from "react";
import { sessionDb } from "./session-db";

export default function ListSpace({ demo, onClose }: { demo?: boolean; onClose: () => void }) {
  const [spaceName, setSpaceName] = useState("");
  const [contactName, setContactName] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [neighbourhood, setNeighbourhood] = useState("");
  const [description, setDescription] = useState("");
  const [hours, setHours] = useState("");
  const [photos, setPhotos] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  const submit = async () => {
    setError("");
    if (!spaceName.trim() || !contactName.trim() || !email.trim()) {
      setError("Add the space name, your name, and an email.");
      return;
    }
    if (demo) { setDone(true); return; }
    setBusy(true);
    const { error: submitError } = await sessionDb.rpc("content_day_request_space", {
      p_data: {
        space_name: spaceName,
        contact_name: contactName,
        contact_email: email,
        address,
        neighbourhood,
        description,
        hours_note: hours,
        photo_urls: photos.split("\n").map((line) => line.trim()).filter(Boolean),
      },
    });
    setBusy(false);
    if (submitError) { setError(submitError.message); return; }
    setDone(true);
  };

  return (
    <div className="rz-book-sheet" role="dialog" aria-labelledby="list-space-title">
      <div className="rz-book-card">
        <p className="rz-book-kicker">Partner spaces</p>
        <h2 id="list-space-title">List your space</h2>
        {done ? (
          <p>Thanks. Rhozeland will review the space before it appears on the booking map.</p>
        ) : (
          <>
            <p className="rz-book-meta">Send the address and a short note. Nothing is published until the team approves it.</p>
            <label>Space name<input value={spaceName} onChange={(e) => setSpaceName(e.target.value)} /></label>
            <label>Your name<input value={contactName} onChange={(e) => setContactName(e.target.value)} autoComplete="name" /></label>
            <label>Email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></label>
            <label>Address<input value={address} onChange={(e) => setAddress(e.target.value)} autoComplete="street-address" /></label>
            <label>Neighbourhood<input value={neighbourhood} onChange={(e) => setNeighbourhood(e.target.value)} /></label>
            <label>Hours<textarea value={hours} onChange={(e) => setHours(e.target.value)} rows={2} /></label>
            <label>Description<textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} /></label>
            <label>Photo links, one per line<textarea value={photos} onChange={(e) => setPhotos(e.target.value)} rows={3} /></label>
            {error && <p className="rz-book-error" role="alert">{error}</p>}
            <button type="button" className="rz-book-next" disabled={busy} onClick={() => void submit()}>{busy ? "Sending" : "Send for review"}</button>
          </>
        )}
        <button type="button" className="rz-book-quiet" onClick={onClose}>Back to booking</button>
      </div>
    </div>
  );
}
