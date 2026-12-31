// Owner/team-only hand-off of a published project to RhozeOS distribution.
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowRight, ArrowUpRight, Check, Megaphone, Send, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { buildHandoff, defaultHandoffForm, PITCH_MAX, HANDOFF_CONFIRM, type HandoffForm } from "./distribution";
import "./distribution.css";

const db = supabase as any;
const EVENT = "rz-handoff-sent";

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

export function HandoffBadge({ projectId, sent }: { projectId?: string; sent?: boolean; network?: boolean }) {
  const map = useHandoffs(projectId && sent === undefined ? [projectId] : []);
  if (!(sent ?? (projectId && map[projectId]))) return null;
  return <span className="rz-dist-badge" title="Sent to distribution on Rhoze"><Megaphone size={14} aria-hidden /> Pitch on Rhoze</span>;
}

/** Keep Tab inside the open sheet, close on Esc, and freeze the page behind it. */
function useDistDialog(open: boolean, locked: boolean, onClose: () => void) {
  const sheetRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const html = document.documentElement;
    const body = document.body;
    const htmlOverflow = html.style.overflow;
    const bodyOverflow = body.style.overflow;
    html.style.overflow = "hidden";
    body.style.overflow = "hidden";
    const focusables = () => [...(sheetRef.current?.querySelectorAll<HTMLElement>("a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex='-1'])") || [])];
    const first = focusables()[0];
    (first || sheetRef.current)?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !locked) {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key !== "Tab") return;
      const list = focusables();
      if (!list.length) {
        e.preventDefault();
        sheetRef.current?.focus();
        return;
      }
      const start = list[0];
      const end = list[list.length - 1];
      if (e.shiftKey && document.activeElement === start) {
        e.preventDefault();
        end.focus();
      } else if (!e.shiftKey && document.activeElement === end) {
        e.preventDefault();
        start.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      html.style.overflow = htmlOverflow;
      body.style.overflow = bodyOverflow;
      previous?.focus();
    };
  }, [open, locked, onClose]);
  return sheetRef;
}

function distHost() {
  // Release mode hides other body children. The active mount stays visible.
  return document.getElementById("release-root") || document.querySelector(".rz-flow") || document.body;
}

export default function SendToDistribution({ project, isOwner }: { project: any; isOwner: boolean }) {
  const [team, setTeam] = useState(false);
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<HandoffForm>(() => defaultHandoffForm());
  const [err, setErr] = useState("");
  const [recordFailed, setRecordFailed] = useState(false);
  const [opening, setOpening] = useState(false);
  // Keep the closer stable so the dialog lock does not reset focus on every keystroke.
  const close = useCallback(() => { if (step !== 2) setOpen(false); }, [step]);
  const sheetRef = useDistDialog(open, step === 2, close);
  const openRhozeOS = async (pitch: string, goal: number | null) => {
    setOpening(true); setErr("");
    const { data, error } = await supabase.functions.invoke("handoff-create", {
      body: {
        release_id: project.id,
        owner_consent: true,
        ticks: { roadmap: true, team: true, files: true, payments: false, goal_cad: goal, deadline: null, backers_get: pitch },
      },
    });
    setOpening(false);
    const redirect = data?.redirect as string | undefined;
    if (error || !redirect) {
      let message = data?.error as string | undefined;
      const context = (error as { context?: Response } | null)?.context;
      if (!message && context) {
        try { message = (await context.json())?.error; } catch { /* The function body is optional. */ }
      }
      setErr(message || "We couldn't open rhozeland.app with your account. Try again.");
      return;
    }
    window.location.assign(redirect);
  };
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

  const start = () => { setForm(defaultHandoffForm(summary.split(/(?<=[.!?])\s/)[0] || "")); setErr(""); setRecordFailed(false); setStep(0); setOpen(true); };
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
    try {
      const res = await db.from("distribution_handoffs").insert(row);
      setRecordFailed(!!res.error);
      if (!res.error) window.dispatchEvent(new Event(EVENT));
    } catch {
      setRecordFailed(true);
    }
    setStep(3);
  };

  const pitchCard = (h: { pitch: string; goal_cad: number | null; open_for_backers: boolean; token_address: string | null }) => (
    <div className="rz-dist-pitch">
      {project.cover_url && <img src={project.cover_url} alt="" />}
      <div>
        <span className="rz-dist-eyebrow"><Megaphone size={16} aria-hidden /> Pitch on Rhoze</span>
        <b>{project.title}</b>
        <p>{h.pitch}</p>
        <div className="rz-dist-tags">
          {/* Crypto status stays off the public card. */}
          <span>{h.open_for_backers ? "Open for backers" : "Backers closed"}</span>
        </div>
        {(h.goal_cad != null || h.token_address) && <small className="rz-dist-meta">{[h.goal_cad != null && `Goal ${Number(h.goal_cad).toLocaleString("en-CA", { style: "currency", currency: "CAD", maximumFractionDigits: 0 })}`, h.token_address && "Token link, test only"].filter(Boolean).join(" · ")}</small>}
      </div>
    </div>
  );

  return <>
    {handoff ? (
      <section className="rz-dist-card is-sent" aria-label="Sent to distribution">
        {pitchCard(handoff)}
        <div className="rz-dist-actions">
          <Button className="rz-btn pri" disabled={opening} onClick={() => openRhozeOS(handoff.pitch, handoff.goal_cad)}>{opening ? "Opening" : "Open in Rhoze"} <ArrowUpRight size={18} /></Button>
          <Button variant="outline" className="rz-btn" onClick={start}>Send an update</Button>
        </div>
        {err && <p className="rz-dist-err" role="alert">{err}</p>}
      </section>
    ) : (
      <section className="rz-dist-card" aria-label="Send to distribution">
        <span className="rz-tile" aria-hidden="true"><Send size={24} /></span>
        <div className="rz-dist-copy">
          <h2>Send to distribution</h2>
          <p>Turn this project into a pitch on Rhoze. Only you and the team see this.</p>
        </div>
        <Button className="rz-btn pri" onClick={start}><Send size={18} /> Send</Button>
      </section>
    )}

    {open && createPortal(
      <div className="rz-dist-modal" onClick={() => close()}>
        <div ref={sheetRef} className="rz-dist-sheet" role="dialog" aria-modal="true" aria-label="Send to distribution" tabIndex={-1} onClick={(e) => e.stopPropagation()}>
          <i className="rz-dist-handle" aria-hidden="true" />
          <header>
            <div className="rz-dist-steps" aria-hidden="true">{["Review", "Choose", "Send"].map((l, i) => <span key={l} className={Math.min(step, 2) >= i ? "on" : ""}>{l}</span>)}</div>
            {step !== 2 && <Button variant="ghost" size="icon" aria-label="Close" onClick={() => setOpen(false)}><X size={20} /></Button>}
          </header>

          {step === 0 && <div className="rz-dist-step" key="s0">
            <h3>Send to Rhoze</h3>
            <p className="rz-dist-confirm">{HANDOFF_CONFIRM}</p>
            <div className="rz-dist-review">
              {project.cover_url ? <img src={project.cover_url} alt="" /> : <div className="rz-dist-nocover" aria-hidden="true">{String(project.title || "R").slice(0, 1)}</div>}
              <div><b>{project.title}</b>{project.creator_name && <small>By {project.creator_name}</small>}{summary && <p>{summary}</p>}</div>
            </div>
            <label className="rz-dist-field"><span>One-line pitch <small>{form.pitch.length}/{PITCH_MAX}</small></span>
              {/* Two lines so the pitch stays readable instead of clipping in a single-line field. */}
              <textarea className="rz-in rz-dist-pitch-in" rows={2} maxLength={PITCH_MAX} value={form.pitch} onChange={(e) => set({ pitch: e.target.value })} placeholder="What is it, and why should people care?" /></label>
            <label className="rz-dist-field"><span>Funding goal in CAD <small>Optional</small></span>
              <input className="rz-in" inputMode="decimal" value={form.goal} onChange={(e) => set({ goal: e.target.value })} placeholder="e.g. 5000" /></label>
          </div>}

          {step === 1 && <div className="rz-dist-step" key="s1">
            <h3>Choose how it goes out</h3>
            <p className="rz-dist-confirm">{HANDOFF_CONFIRM}</p>
            {/* Off until the creator opts in, including when they send an update to an existing draft. */}
            <label className="rz-dist-toggle"><div><b>Open for backers</b><small>Off by default. Turn this on only if people should be able to back this pitch.</small></div><Switch checked={form.openForBackers} onCheckedChange={(v) => set({ openForBackers: v })} aria-label="Open for backers" /></label>
            <label className="rz-dist-toggle"><div><b>Optional token link</b><small>Off by default. Most projects don't need one.</small></div><Switch checked={form.tokenOn} onCheckedChange={(v) => set({ tokenOn: v })} aria-label="Optional token link" /></label>
            {form.tokenOn && <label className="rz-dist-field rz-dist-reveal"><span>Token address <small>Optional</small></span>
              <input className="rz-in" value={form.tokenAddress} onChange={(e) => set({ tokenAddress: e.target.value })} placeholder="Paste the token address" /></label>}
          </div>}

          {step === 2 && <div className="rz-dist-step rz-dist-sending" key="s2" role="status" aria-live="polite">
            <div className="rz-tile rz-dist-orb" aria-hidden="true"><Send size={24} /></div>
            <h3>Preparing your pitch...</h3>
            <p>Handing over {project.title}.</p>
            <div className="rz-dist-bar" aria-hidden="true"><i /></div>
          </div>}

          {step === 3 && <div className="rz-dist-step" key="s3">
            <div className="rz-tile rz-dist-done"><Check size={24} /></div>
            <h3>{recordFailed ? "Your pitch link is ready" : "Sent to distribution"}</h3>
            {pitchCard({ pitch: form.pitch.trim(), goal_cad: buildHandoff(project.id, form).row?.goal_cad ?? null, open_for_backers: form.openForBackers, token_address: form.tokenOn ? form.tokenAddress : null })}
            {recordFailed && <p className="rz-dist-fine" role="status">The hand-off record wasn't saved yet; the pitch link still works.</p>}
            <p className="rz-dist-fine">This is a test hand-off: no payment was taken and nothing is live to the public yet.</p>
          </div>}

          {err && <p className="rz-dist-err" role="alert">{err}</p>}
          <footer>
            {step === 1 && <Button variant="outline" className="rz-btn" onClick={() => { setErr(""); setStep(0); }}>Back</Button>}
            {step === 0 && <Button className="rz-btn pri" onClick={next}>Continue <ArrowRight size={18} /></Button>}
            {step === 1 && <Button className="rz-btn pri" onClick={send}><Send size={18} /> Send to Rhoze</Button>}
            {step === 3 && <><Button variant="outline" className="rz-btn" onClick={() => setOpen(false)}>Done</Button><Button className="rz-btn pri" disabled={opening} onClick={() => openRhozeOS(form.pitch, buildHandoff(project.id, form).row?.goal_cad ?? null)}>{opening ? "Opening" : "Open in Rhoze"} <ArrowUpRight size={18} /></Button></>}
          </footer>
        </div>
      </div>,
      distHost()
    )}
  </>;
}
