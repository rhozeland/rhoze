// Raise backing. The sheet still sends a private draft to RhozeOS. The label stays about the project, not a coin.
import { useState } from "react";
import { createPortal } from "react-dom";
import { supabase } from "@/integrations/supabase/client";
import { pitchUrl, defaultHandoffForm } from "./distribution";

export default function TakeToRhozeOS({ project, startOpen = false, embed = false, asCard = false }: { project: any; startOpen?: boolean; embed?: boolean; asCard?: boolean }) {
  const [open, setOpen] = useState(startOpen);
  const [roadmap, setRoadmap] = useState(true);
  const [team, setTeam] = useState(false);
  const [files, setFiles] = useState(false);
  const [payments, setPayments] = useState(false);
  const [goal, setGoal] = useState("");
  const [deadline, setDeadline] = useState("");
  const [backers, setBackers] = useState("");
  const [consent, setConsent] = useState(false);
  const [err, setErr] = useState("");
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);

  const send = async () => {
    setBusy(true); setErr("");
    const { data, error } = await supabase.functions.invoke("handoff-create", {
      body: {
        release_id: project.id,
        ticks: { roadmap, team, files, payments, goal_cad: goal ? Number(goal) : null, deadline: deadline || null, backers_get: backers },
        owner_consent: consent,
      },
    });
    setBusy(false);
    if (error || !data?.redirect) {
      setErr("We couldn't take this over. Nothing was sent. Try again.");
      return;
    }
    setLink(data.redirect);
    window.location.href = data.redirect;
  };

  const fallback = pitchUrl(
    { id: project.id, title: (project.title || "").slice(0, 120), cover_url: /^https:\/\//.test(project.cover_url || "") ? project.cover_url : null, creator_name: project.creator_name, slug: project.slug },
    defaultHandoffForm(String(project.answers?.making || project.answers?.description || "").slice(0, 140)),
  );

  const opener = asCard
    ? <button type="button" className="rz-backers" onClick={() => setOpen(true)}><span><b>Continue</b><small>Open a private draft for this project.</small></span>{/* Visible pill so this row matches Approve and Accept. */}<span className="rz-pill">Continue</span></button>
    : <button type="button" className="rz-pill" onClick={() => setOpen(true)}>Continue</button>;
  const sheet = (
    <>
      {opener}
      {open && createPortal(
        <div className="rz-modal-back" style={{ position: "fixed", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" }} onClick={() => setOpen(false)}>
        <form className="rz-modal" style={{ position: "fixed", left: "50%", top: "50%", transform: "translate(-50%, -50%)", margin: 0 }} onClick={(e) => e.stopPropagation()} onSubmit={(e) => { e.preventDefault(); send(); }}>
          <h2>Continue</h2>
          <p>This opens a private draft. Nothing is public until you publish it.</p>
          <label><input type="checkbox" checked disabled /> Project details and cover</label>
          <label><input type="checkbox" checked={roadmap} onChange={(e) => setRoadmap(e.target.checked)} /> Roadmap and milestones</label>
          <label><input type="checkbox" checked={team} onChange={(e) => setTeam(e.target.checked)} /> Team and collaborators</label>
          <label><input type="checkbox" checked={files} onChange={(e) => setFiles(e.target.checked)} /> Files</label>
          <label><input type="checkbox" checked={payments} onChange={(e) => setPayments(e.target.checked)} /> Payment history, private receipts only</label>
          <label>What backers get<textarea value={backers} maxLength={2000} onChange={(e) => setBackers(e.target.value)} /></label>
          <label>CAD goal<input value={goal} inputMode="decimal" onChange={(e) => setGoal(e.target.value)} /></label>
          <label>Deadline<input type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} /></label>
          <label><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} /> The owner asked for this</label>
          {err && <p role="alert">{err}</p>}
          {link && <p>Draft ready. <a href={link}>Open it</a></p>}
          <div className="row">
            <button type="button" className="ghost" onClick={() => setOpen(false)}>Close</button>
            <button className="done" disabled={busy} type="submit">{busy ? "Sending" : "Continue"}</button>
          </div>
          <p><a href={fallback}>Open the short link</a> if the draft cannot be sent.</p>
        </form>
        </div>,
        document.getElementById("release-root") || document.body
      )}
    </>
  );
  // Overview uses the quiet card. The black pill stays for any other caller.
  if (embed || asCard) return sheet;
  return <section style={{ width: "min(720px, 100%)" }}>{sheet}</section>;
}
