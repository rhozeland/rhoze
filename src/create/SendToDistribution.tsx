// Owner/team-only hand-off of a published project to RhozeOS distribution.
import { useEffect, useState } from "react";
import { ArrowRight, ArrowUpRight, Check, Rocket, Send, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { buildHandoff, defaultHandoffForm, pitchUrl, PITCH_MAX, type HandoffForm } from "./distribution";
import "./distribution.css";

const db = supabase as any;
const EVENT = "rz-handoff-sent";
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Latest hand-off per project for the signed-in owner or team member; empty for everyone else. */
export function useHandoffs(projectIds: string[]) {
  const [map, setMap] = useState<Record<string, any>>({});
  const key = projectIds.join(",");
  useEffect(() => {
    if (!key) return;
    let on = true;
    const load = async () => {
      const { data: s } = await supabase.auth.getSession();
      if (!s.session) return;
      const { data } = await db.from("distribution_handoffs").select("id,project_id,pitch,goal_cad,open_for_backers,token_address,status,created_at").in("project_id", key.split(",")).order("created_at", { ascending: true });
      if (on && data) setMap(Object.fromEntries(data.map((h: any) => [h.project_id, h])));
    };
    load();
    window.addEventListener(EVENT, load);
    return () => { on = false; window.removeEventListener(EVENT, load); };
  }, [key]);
  return map;
}

export function HandoffBadge({ projectId, sent, network }: { projectId?: string; sent?: boolean; network?: boolean }) {
  const map = useHandoffs(projectId && sent === undefined ? [projectId] : []);
  if (!(sent ?? (projectId && map[projectId]))) return null;
  return <span className="rz-dist-badge" title="Sent to distribution on RhozeOS (test network)"><Rocket size={11} /> Pitch on RhozeOS{network ? " · Test network" : ""}</span>;
}

export default function SendToDistribution({ project, isOwner }: { project: any; isOwner: boolean }) {
  const [team, setTeam] = useState(false);
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<HandoffForm>(() => defaultHandoffForm());
  const [err, setErr] = useState("");
  const handoff = useHandoffs(isOwner || team ? [project.id] : [])[project.id];
  const summary = String(project.answers?.description || project.answers?.making || "").trim();

  useEffect(() => {
    if (isOwner) return;
    supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user) return;
      const { data: ok } = await db.rpc("is_team_member", { _user_id: data.user.id });
      setTeam(ok === true);
    });
  }, [isOwner]);

  if (!(isOwner || team) || project.status !== "published") return null;

  const start = () => { setForm(defaultHandoffForm(summary.split(/(?<=[.!?])\s/)[0] || "")); setErr(""); setStep(0); setOpen(true); };
  const set = (patch: Partial<HandoffForm>) => { setForm((f) => ({ ...f, ...patch })); setErr(""); };
  const next = () => {
    const { error } = buildHandoff(project.id, step === 0 ? { ...form, tokenOn: false } : form);
    if (error) return setErr(error);
    setStep(step + 1);
  };
  const send = async () => {
    const { row, error } = buildHandoff(project.id, form);
    if (!row) return setErr(error || "");
    setStep(2);
    const [res] = await Promise.all([db.from("distribution_handoffs").insert(row), wait(1900)]);
    if (res.error) { setErr("Couldn't send this to distribution. Please try again."); return setStep(1); }
    window.dispatchEvent(new Event(EVENT));
    setStep(3);
  };

  const pitchCard = (h: { pitch: string; goal_cad: number | null; open_for_backers: boolean; token_address: string | null }) => (
    <div className="rz-dist-pitch">
      {project.cover_url && <img src={project.cover_url} alt="" />}
      <div>
        <span className="rz-dist-eyebrow"><Rocket size={12} /> Pitch on RhozeOS · Test network</span>
        <b>{project.title}</b>
        <p>{h.pitch}</p>
        <div className="rz-dist-tags">
          {h.goal_cad != null && <span>Goal {Number(h.goal_cad).toLocaleString("en-CA", { style: "currency", currency: "CAD", maximumFractionDigits: 0 })}</span>}
          <span>{h.open_for_backers ? "Open for backers" : "Backers closed"}</span>
          {h.token_address && <span>Token link · test only</span>}
        </div>
      </div>
    </div>
  );

  return <>
    {handoff ? (
      <section className="rz-dist-card is-sent" aria-label="Sent to distribution">
        {pitchCard(handoff)}
        <div className="rz-dist-actions">
          <Button asChild className="rz-btn pri"><a href={pitchUrl(project.id)} target="_blank" rel="noopener">Open in RhozeOS <ArrowUpRight size={15} /></a></Button>
          <Button variant="outline" className="rz-btn" onClick={start}>Send an update</Button>
        </div>
      </section>
    ) : (
      <section className="rz-dist-card" aria-label="Send to distribution">
        <div className="rz-dist-glow" aria-hidden="true" />
        <div>
          <span className="rz-dist-eyebrow">Only you and the team see this</span>
          <h2>Ready for the world? Send to distribution</h2>
          <p>Turn this finished project into a pitch on RhozeOS, where backers can find it. Takes under a minute.</p>
        </div>
        <Button className="rz-btn pri" onClick={start}><Send size={15} /> Send to distribution</Button>
      </section>
    )}

    {open && (
      <div className="rz-modal rz-dist-modal" onClick={() => step !== 2 && setOpen(false)}>
        <div className="rz-dist-sheet" role="dialog" aria-modal="true" aria-label="Send to distribution" onClick={(e) => e.stopPropagation()}>
          <header>
            <div className="rz-dist-steps" aria-hidden="true">{["Review", "Choose", "Send"].map((l, i) => <span key={l} className={Math.min(step, 2) >= i ? "on" : ""}>{l}</span>)}</div>
            <span className="rz-dist-test">DevNet · test only</span>
            {step !== 2 && <Button variant="ghost" size="icon" aria-label="Close" onClick={() => setOpen(false)}><X size={16} /></Button>}
          </header>

          {step === 0 && <div className="rz-dist-step" key="s0">
            <h3>Review your pitch</h3>
            <div className="rz-dist-review">
              {project.cover_url ? <img src={project.cover_url} alt="" /> : <div className="rz-dist-nocover" aria-hidden="true">{String(project.title || "R").slice(0, 1)}</div>}
              <div><b>{project.title}</b>{project.creator_name && <small>By {project.creator_name}</small>}{summary && <p>{summary}</p>}</div>
            </div>
            <label className="rz-dist-field"><span>One-line pitch <small>{form.pitch.length}/{PITCH_MAX}</small></span>
              <input className="rz-in" maxLength={PITCH_MAX} value={form.pitch} onChange={(e) => set({ pitch: e.target.value })} placeholder="What is it, and why should people care?" /></label>
            <label className="rz-dist-field"><span>Funding goal in CAD <small>Optional</small></span>
              <input className="rz-in" inputMode="decimal" value={form.goal} onChange={(e) => set({ goal: e.target.value })} placeholder="e.g. 5000" /></label>
          </div>}

          {step === 1 && <div className="rz-dist-step" key="s1">
            <h3>Choose how it goes out</h3>
            <label className="rz-dist-toggle"><div><b>Open for backers</b><small>People on RhozeOS can back this pitch.</small></div><Switch checked={form.openForBackers} onCheckedChange={(v) => set({ openForBackers: v })} aria-label="Open for backers" /></label>
            <label className="rz-dist-toggle"><div><b>Optional token link</b><small>Off by default. Most projects don't need one.</small></div><Switch checked={form.tokenOn} onCheckedChange={(v) => set({ tokenOn: v })} aria-label="Optional token link" /></label>
            {form.tokenOn && <label className="rz-dist-field rz-dist-reveal"><span>pump.fun token address <small>Optional. Test network only</small></span>
              <input className="rz-in" value={form.tokenAddress} onChange={(e) => set({ tokenAddress: e.target.value })} placeholder="Paste the token address" /></label>}
          </div>}

          {step === 2 && <div className="rz-dist-step rz-dist-sending" key="s2" role="status" aria-live="polite">
            <div className="rz-dist-orb" aria-hidden="true"><Rocket size={26} /></div>
            <h3>Opening RhozeOS...</h3>
            <p>Handing over {project.title}.</p>
            <div className="rz-dist-bar" aria-hidden="true"><i /></div>
          </div>}

          {step === 3 && <div className="rz-dist-step" key="s3">
            <div className="rz-dist-done"><Check size={18} /></div>
            <h3>Sent to distribution</h3>
            {pitchCard({ pitch: form.pitch.trim(), goal_cad: buildHandoff(project.id, form).row?.goal_cad ?? null, open_for_backers: form.openForBackers, token_address: form.tokenOn ? form.tokenAddress : null })}
            <p className="rz-dist-fine">This is a test hand-off. No payment was taken and nothing is live to the public yet.</p>
          </div>}

          {err && <p className="rz-dist-err" role="alert">{err}</p>}
          <footer>
            {step === 1 && <Button variant="outline" className="rz-btn" onClick={() => { setErr(""); setStep(0); }}>Back</Button>}
            {step === 0 && <Button className="rz-btn pri" onClick={next}>Continue <ArrowRight size={15} /></Button>}
            {step === 1 && <Button className="rz-btn pri" onClick={send}><Send size={15} /> Send to RhozeOS</Button>}
            {step === 3 && <><Button variant="outline" className="rz-btn" onClick={() => setOpen(false)}>Done</Button><Button asChild className="rz-btn pri"><a href={pitchUrl(project.id)} target="_blank" rel="noopener">Open in RhozeOS <ArrowUpRight size={15} /></a></Button></>}
          </footer>
        </div>
      </div>
    )}
  </>;
}
