import { useEffect, useState } from "react";
import { Inbox, Check, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { addLocalDeclined, groupApplications, localDeclined, type Application } from "./team-roster";
import "./team.css";

/** Owner's applications, grouped by role. Approve marks the applicant hired and hands them to the team roster.
 *  Decline is saved through the same owner-checked function; where that is not available yet it is kept on this device. */
export default function ApplicationsPanel({ releaseId, onApproved }: { releaseId: string; onApproved: (app: Application) => Promise<boolean> }) {
  const [apps, setApps] = useState<Application[] | null>(null);
  const [hidden, setHidden] = useState<string[]>(() => localDeclined());
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  useEffect(() => {
    let alive = true;
    (supabase.rpc as any)("release_list_applications", { p_token: localStorage.getItem("rz_release_token"), p_id: releaseId })
      .then(({ data, error }: any) => { if (!alive) return; setApps(error ? [] : data || []); if (error) setErr("Applications could not be loaded. Reload to try again."); });
    return () => { alive = false; };
  }, [releaseId]);
  const setStatus = (id: string, status: string) => (supabase.rpc as any)("release_set_application_status", { p_token: localStorage.getItem("rz_release_token"), p_app_id: id, p_status: status });
  const approve = async (a: Application) => {
    setBusy(a.id); setErr("");
    const { error } = await setStatus(a.id, "hired");
    if (error) { setBusy(""); return setErr(`${a.name} could not be approved. Try again.`); }
    setApps((list) => (list || []).map((x) => (x.id === a.id ? { ...x, status: "hired" } : x)));
    const added = await onApproved(a);
    setBusy("");
    if (!added) setErr(`${a.name} is approved, but could not be added to the team list. Save the team to try again.`);
  };
  const decline = async (a: Application) => {
    setBusy(a.id); setErr("");
    const { error } = await setStatus(a.id, "declined");
    setBusy("");
    if (error) setHidden(addLocalDeclined(a.id));
    else setApps((list) => (list || []).map((x) => (x.id === a.id ? { ...x, status: "declined" } : x)));
  };
  const groups = groupApplications(apps || [], hidden);
  const localOnly = (apps || []).some((a) => hidden.includes(a.id) && a.status !== "declined");
  return (
    <section className="rz-apps" aria-label="Applications">
      <div className="rz-apps-head"><span className="rz-tile" aria-hidden><Inbox size={24} /></span><h3>Applications</h3></div>
      {apps === null ? <p className="rz-apps-empty">Loading…</p> : !groups.length ? <p className="rz-apps-empty">No applications waiting.</p> : groups.map((g) => (
        <div className="rz-apps-group" key={g.index}>
          <h4>{g.role} · {g.list.length}</h4>
          {g.list.map((a) => (
            <article className="rz-app" key={a.id}>
              <div className="rz-app-top"><b>{a.name}</b>{a.status === "hired" && <span className="rz-state joined"><i aria-hidden />Approved</span>}</div>
              {a.availability && <p>{a.availability}</p>}
              {a.link && <a href={a.link} target="_blank" rel="noopener noreferrer nofollow">{a.link}</a>}
              {Array.isArray(a.files) && (a.files as any[]).map((f, i) => <a key={i} href={f.url} target="_blank" rel="noopener noreferrer nofollow">{f.name || `File ${i + 1}`}</a>)}
              {a.status !== "hired" && <div className="rz-app-acts">
                <button type="button" className="pri" disabled={!!busy} onClick={() => approve(a)}><Check size={16} aria-hidden />{busy === a.id ? "Saving…" : "Approve"}</button>
                <button type="button" disabled={!!busy} onClick={() => decline(a)}><X size={16} aria-hidden />Decline</button>
              </div>}
            </article>
          ))}
        </div>
      ))}
      {err && <p className="rz-apps-note" role="alert">{err}</p>}
      {localOnly && <p className="rz-apps-note">Decline saved on this device until the update is applied.</p>}
    </section>
  );
}
