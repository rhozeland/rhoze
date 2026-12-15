// Create Project intake. One question group per screen, rising into place.
// Hire stays private. The Creator Board is not part of this form.
import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, ArrowRight, Bookmark, CircleHelp, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Shell } from "@/create/shared";
import AuthModal from "@/create/AuthModal";
import { callDays, fmtTime, slotsForDay } from "@/create/call-slots";
import {
  CALL_LINE, CATEGORIES, CURRENCIES, EMPTY, HELP, HIRE_BUTTON, RATE_UNITS, SKIP_LINE,
  applyIntent, briefMessage, demoDraft, publicAnswers, publicRole, readSaved, roleErrors, stepErrors, stepLabel, stepsFor,
  type Draft, type Role, type StepId,
} from "./create-project-flow";
import "@/create/liquid-board.css";
import "./start-intake.css";

const KEY = "rz-create-project-v1";
const ease = [0.2, 0.8, 0.2, 1] as const;

const newRole = (): Role => ({
  id: crypto.randomUUID(), title: "", count: "1", timing: "", amount: "", currency: "CAD",
  rateUnit: "per day", discuss: false, location: "", responsibilities: "", skills: "",
});

export default function StartIntake() {
  const demoBoot = useMemo(() => {
    const q = new URLSearchParams(location.search);
    const kind = q.get("demo");
    if (kind !== "create" && kind !== "hire") return null;
    const draft = demoDraft(kind);
    const steps = stepsFor(draft);
    const wanted = q.get("step") as StepId | null;
    const index = wanted && steps.includes(wanted) ? steps.indexOf(wanted) : 0;
    return { draft, index };
  }, []);
  const saved = useMemo(() => demoBoot ?? (function () { try { return readSaved(localStorage.getItem(KEY)); } catch { return readSaved(null); } })(), [demoBoot]);
  const sentPath = typeof location !== "undefined" && (location.pathname.includes("brief-sent") || location.hash.includes("brief-sent"));
  const [d, setD] = useState<Draft>(saved.draft);
  const [index, setIndex] = useState(saved.index);
  const [dir, setDir] = useState(1);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [help, setHelp] = useState(false);
  const [role, setRole] = useState<Role | null>(null);
  const [roleErr, setRoleErr] = useState<Record<string, string>>({});
  const [person, setPerson] = useState("");
  const [day, setDay] = useState(() => callDays()[0] || "");
  const [sessionEmail, setSessionEmail] = useState("");
  const [uid, setUid] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<"brief" | "live" | "private" | "">(sentPath ? "brief" : "");
  const [releaseId, setReleaseId] = useState("");
  const [ai, setAi] = useState("");
  const reduce = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const steps = stepsFor(d);
  const step = steps[Math.min(index, steps.length - 1)];
  const hire = d.intent === "hire";

  useEffect(() => { if (!demoBoot) localStorage.setItem(KEY, JSON.stringify({ draft: d, index })); }, [d, index, demoBoot]);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setUid(data.session?.user.id || "");
      setSessionEmail(data.session?.user.email || "");
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => {
      setUid(s?.user.id || "");
      setSessionEmail(s?.user.email || "");
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const patch = (p: Partial<Draft>) => setD((cur) => ({ ...cur, ...p }));
  const go = (next: number) => {
    const errs = stepErrors(step, d);
    if (next > index && Object.keys(errs).length) { setErrors(errs); return; }
    setErrors({});
    setDir(next > index ? 1 : -1);
    setIndex(Math.max(0, Math.min(steps.length - 1, next)));
  };

  const saveRole = () => {
    if (!role) return;
    const errs = roleErrors(role);
    if (Object.keys(errs).length) { setRoleErr(errs); return; }
    patch({ roles: [...d.roles.filter((r) => r.id !== role.id), role] });
    setRole(null); setRoleErr({});
  };

  const suggest = async () => {
    const { data, error } = await supabase.functions.invoke("release-brief", { body: { title: d.title || "Project", project_type: "artist", seed: d.making } });
    if (error || !data?.text && !data?.brief) { setAi(d.making); return; }
    setAi(String(data.text || data.brief || data.description || ""));
  };

  const finish = async () => {
    if (demoBoot) {
      setDone(hire ? "brief" : d.visibility === "public" ? "live" : "private");
      return;
    }
    if (!uid) return;
    setBusy(true); setErrors({});
    const token = localStorage.getItem("rz_release_token") || crypto.randomUUID().replace(/-/g, "") + crypto.randomUUID().replace(/-/g, "").slice(0, 8);
    localStorage.setItem("rz_release_token", token);
    const email = sessionEmail;
    const answers = publicAnswers(d);
    const payload = {
      intent: d.intent || "create",
      title: d.title.trim(),
      creator_name: d.creatorName.trim(),
      creator_email: email,
      answers,
      budget_cents: d.budgetUnsure ? 0 : Math.round(Number(d.budget) * 100) || 0,
      milestones: d.nextMilestone.trim() ? [{ title: d.nextMilestone.trim(), deliverable: "", amount_cents: 0 }] : [],
      roles: d.roles,
      people: d.people,
      reference_link: d.referenceLink.trim(),
      call_slot: d.slot,
      help: d.help,
      message: briefMessage(d, email),
      publish: d.intent === "create" && d.visibility === "public",
    };
    const { data, error } = await supabase.rpc("rz_finalize_project" as never, { p_token: token, p_data: payload } as never);
    setBusy(false);
    if (error || !data) { setErrors({ form: "We couldn't save this yet. Your draft is still on this device." }); return; }
    const id = String((data as { release_id?: string }).release_id || data);
    setReleaseId(id);
    localStorage.removeItem(KEY);
    if (hire) {
      setDone("brief");
      if (!location.pathname.includes("brief-sent")) history.pushState({}, "", "/start/brief-sent");
    } else setDone(d.visibility === "public" ? "live" : "private");
  };

  const slots = day ? slotsForDay(day, []).slice(0, 8) : [];

  return (
    <Shell className="rz-lab">
      <div className="rz-cp">
        {done ? <Done kind={done} email={sessionEmail} releaseId={releaseId} /> : (
          <>
            <header className="rz-cp-bar">
              <div className="rz-cp-progress" aria-label="Progress">
                {steps.map((id, i) => (
                  <button key={id} type="button" aria-label={stepLabel(id)} aria-current={i === index ? "step" : undefined} className={i === index ? "on" : i < index ? "done" : ""} onClick={() => i < index && go(i)}>
                    <i />
                    {i === index && <span>{stepLabel(id)}</span>}
                  </button>
                ))}
              </div>
              <div className="rz-cp-icons">
                <button type="button" aria-label="Save draft" onClick={() => { localStorage.setItem(KEY, JSON.stringify({ draft: d, index })); }}><Bookmark size={18} /></button>
                <button type="button" aria-label="Help" onClick={() => setHelp(true)}><CircleHelp size={18} /></button>
                <a href="/discover.html" aria-label="Exit"><X size={18} /></a>
              </div>
            </header>
            <AnimatePresence mode="wait" custom={dir}>
              <motion.section
                key={step}
                custom={dir}
                initial={reduce ? { opacity: 0 } : { opacity: 0, y: 56 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduce ? { opacity: 0 } : { opacity: 0, y: -28 }}
                transition={{ duration: reduce ? 0.01 : 0.55, ease }}
                className="rz-cp-sheet"
              >
                <p className="rz-cp-count">Step {index + 1} of {steps.length}</p>
                <StepBody step={step} d={d} hire={hire} errors={errors} patch={patch} setD={setD} role={role} setRole={setRole} roleErr={roleErr} saveRole={saveRole} person={person} setPerson={setPerson} day={day} setDay={setDay} slots={slots} suggest={suggest} ai={ai} setAi={setAi} />
                {errors.form && <p role="alert">{errors.form}</p>}
                {step === "confirm" && !uid && !demoBoot && <AuthModal inline onClose={() => {}} onDone={() => {}} redirectTo={location.href} action={hire ? " and send your brief" : " and continue"} />}
                {step === "confirm" && (uid || demoBoot) && (
                  <button type="button" className="rz-pill" disabled={busy} onClick={finish}>
                    {busy ? "Saving" : hire ? HIRE_BUTTON : d.visibility === "public" ? "Publish Project" : "Create private project"}
                  </button>
                )}
              </motion.section>
            </AnimatePresence>
            <footer className="rz-cp-foot">
              <button type="button" className="rz-pill rz-pill--glass" onClick={() => go(index - 1)} disabled={index === 0} aria-label="Back"><ArrowLeft size={18} /></button>
              {step !== "confirm" && <button type="button" className="rz-pill" onClick={() => go(index + 1)}>{step === "conversation" && d.intent === "create" && d.visibility === "public" ? "Continue to publishing review" : "Continue"} <ArrowRight size={18} /></button>}
            </footer>
          </>
        )}
        {help && (
          <div className="rz-modal-back" onClick={() => setHelp(false)}>
            <div className="rz-modal" onClick={(e) => e.stopPropagation()}>
              <h2>Help</h2>
              <p>You can leave a field blank when it says optional. Nothing here is published until you choose that on the last step. Hiring Rhozeland does not commit you to a price.</p>
              <a className="rz-pill" href="mailto:collab@rhozeland.com">collab@rhozeland.com</a>
              <button type="button" className="ghost" onClick={() => setHelp(false)}>Close</button>
            </div>
          </div>
        )}
      </div>
    </Shell>
  );
}

function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: React.ReactNode }) {
  return <label className="rz-cp-field"><span>{label}</span>{hint && <small>{hint}</small>}{children}{error && <em role="alert">{error}</em>}</label>;
}

function StepBody(props: {
  step: StepId; d: Draft; hire: boolean; errors: Record<string, string>; patch: (p: Partial<Draft>) => void; setD: React.Dispatch<React.SetStateAction<Draft>>;
  role: Role | null; setRole: (r: Role | null) => void; roleErr: Record<string, string>; saveRole: () => void;
  person: string; setPerson: (s: string) => void; day: string; setDay: (s: string) => void; slots: Date[];
  suggest: () => void; ai: string; setAi: (s: string) => void;
}) {
  const { step, d, hire, errors, patch, setD, role, setRole, roleErr, saveRole, person, setPerson, day, setDay, slots, suggest, ai, setAi } = props;
  if (step === "start") return (
    <>
      <h1>What would you like to do?</h1>
      <p className="lead">Choose the closest starting point.</p>
      <div className="rz-cp-choices">
        <button type="button" aria-pressed={d.intent === "create"} onClick={() => setD(applyIntent(d, "create"))}><b>Create project</b><span>I have an idea and want a clear place to develop it.</span></button>
        <button type="button" aria-pressed={d.intent === "hire"} onClick={() => setD(applyIntent(d, "hire"))}><b>Discuss hiring Rhozeland</b><span>I want to explore working with Rhozeland's creative team.</span></button>
      </div>
      {errors.intent && <p role="alert">{errors.intent}</p>}
      <p className="quiet">You can change this later. Requesting help does not commit you to hiring.</p>
      <p className="quiet">You can start here without an account. We'll ask you to sign in or create one later.</p>
    </>
  );
  if (step === "idea") return (
    <>
      <h1>Tell us what you're making</h1>
      <p className="lead">Start with what you know. Your project stays private until you choose to publish it.</p>
      <div className="rz-cp-grid">
        <Field label="Project name" hint="Required" error={errors.title}><input value={d.title} placeholder="Name your project" maxLength={120} onChange={(e) => patch({ title: e.target.value })} /></Field>
        <Field label="Creator or organization name" hint="Optional"><input value={d.creatorName} placeholder="Your name or organization" maxLength={100} onChange={(e) => patch({ creatorName: e.target.value })} /></Field>
      </div>
      <Field label="What are you creating, and what do you hope to achieve?" hint="Required. Write a short description, record a video, or do both." error={errors.making}>
        <textarea value={d.making} placeholder="Write a few sentences about your project" maxLength={4000} rows={5} onChange={(e) => patch({ making: e.target.value })} />
      </Field>
      <div className="rz-cp-row">
        <button type="button" className="rz-pill rz-pill--glass" onClick={suggest}>Refine with AI</button>
      </div>
      {ai && (
        <div className="rz-cp-ai">
          <p className="eyebrow">AI suggestion</p>
          <p>Suggested revision. Your original stays unchanged until you choose a version.</p>
          <p>{ai}</p>
          <button type="button" className="rz-pill" onClick={() => { patch({ making: ai }); setAi(""); }}>Use suggestion</button>
          <button type="button" className="rz-pill rz-pill--glass" onClick={() => setAi("")}>Keep my original</button>
        </div>
      )}
      <Field label="Category" hint="Optional. Select all that apply">
        <div className="rz-cp-chips">{CATEGORIES.map((c) => <button type="button" key={c} aria-pressed={d.categories.includes(c)} onClick={() => patch({ categories: d.categories.includes(c) ? d.categories.filter((x) => x !== c) : [...d.categories, c] })}>{c}</button>)}</div>
      </Field>
      <Field label="Project banner" hint="Optional. Appears at the top of your workspace and can be used on your public project page.">
        <input type="range" min={0} max={100} value={d.bannerPosition} aria-label="Vertical position" onChange={(e) => patch({ bannerPosition: Number(e.target.value) })} />
      </Field>
      <Field label="Share your inspiration" hint="Optional. Private references. Only you and our team can see these." error={errors.referenceLink}>
        <input value={d.referenceLink} placeholder="Paste a link" onChange={(e) => patch({ referenceLink: e.target.value })} />
      </Field>
    </>
  );
  if (step === "details") return (
    <>
      <h1>What do you know so far?</h1>
      <p className="lead">{hire ? "Add any planning details you know. This brief stays private." : "Add any planning details you know, then choose a visibility option. Your draft stays private until you choose to publish."}</p>
      <Field label="Estimated budget" hint="Optional. What do you expect the whole project to cost? A rough estimate is fine.">
        <div className="rz-cp-row">
          <input inputMode="decimal" value={d.budget} disabled={d.budgetUnsure} placeholder="Amount" onChange={(e) => patch({ budget: e.target.value })} />
          <select value={d.currency} aria-label="Currency" onChange={(e) => patch({ currency: e.target.value })}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select>
        </div>
        <label className="check"><input type="checkbox" checked={d.budgetUnsure} onChange={(e) => patch({ budgetUnsure: e.target.checked })} /> Not sure yet</label>
      </Field>
      <label className="check"><input type="checkbox" checked={d.estimateHelp} onChange={(e) => patch({ estimateHelp: e.target.checked })} /> Request help with an estimate. The Rhozeland team can help you work through an estimate.</label>
      <h2>Timing and place</h2>
      <Field label="Estimated release date or timeframe" hint="Optional"><input value={d.timing} placeholder="e.g. Fall 2026 or not sure yet" onChange={(e) => patch({ timing: e.target.value })} /></Field>
      <label className="check"><input type="checkbox" checked={d.timingFlexible} onChange={(e) => patch({ timingFlexible: e.target.checked })} /> My timing is flexible</label>
      <Field label="Location or remote preference" hint="Optional"><input value={d.place} placeholder="City, region, or remote" onChange={(e) => patch({ place: e.target.value })} /></Field>
      {!hire && (
        <Field label="Project visibility" hint="Required. Choose how your project should appear when you publish. You can change this later." error={errors.visibility}>
          <div className="rz-cp-choices">
            <button type="button" aria-pressed={d.visibility === "public"} onClick={() => patch({ visibility: "public" })}><b>Public project</b><span>Visible on Rhozeland after publishing.</span></button>
            <button type="button" aria-pressed={d.visibility === "private"} onClick={() => patch({ visibility: "private" })}><b>Private project</b><span>Only visible to you and people you invite.</span></button>
          </div>
        </Field>
      )}
    </>
  );
  if (step === "team") {
    const options = hire
      ? [["just_me", "Just me for now"], ["known", "Add people I know"], ["rhozeland", "Request help from Rhozeland"]]
      : [["just_me", "Just me for now"], ["known", "Add people I know"], ["open_roles", "Find collaborators through open roles"], ["rhozeland", "Request help from Rhozeland"]];
    return (
      <>
        <h1>Who's involved?</h1>
        <p className="lead">Work on your own, list people you know, outline open roles, or ask Rhozeland for support.</p>
        <div className="rz-cp-chips">{options.map(([id, label]) => <button type="button" key={id} aria-pressed={d.team.includes(id)} onClick={() => patch({ team: d.team.includes(id) ? d.team.filter((t) => t !== id) : [...d.team, id] })}>{label}</button>)}</div>
        {errors.team && <p role="alert">{errors.team}</p>}
        {d.team.includes("known") && (
          <Field label="People you know" hint="Not invited yet. Invitations are a later step." error={errors.people}>
            <div className="rz-cp-row">
              <input value={person} placeholder="Name or email" onChange={(e) => setPerson(e.target.value)} />
              <button type="button" className="rz-pill rz-pill--glass" onClick={() => { if (!person.trim()) return; patch({ people: [...d.people, person.trim()] }); setPerson(""); }}>Add</button>
            </div>
            {d.people.map((p) => <span key={p} className="rz-cp-person">{p} <button type="button" aria-label={`Remove ${p}`} onClick={() => patch({ people: d.people.filter((x) => x !== p) })}>Remove</button></span>)}
          </Field>
        )}
        {!hire && d.team.includes("open_roles") && (
          <div>
            <div className="rz-cp-row"><h2>Open roles</h2><button type="button" className="rz-pill rz-pill--glass" onClick={() => setRole(newRole())}>Add open role</button></div>
            {errors.roles && <p role="alert">{errors.roles}</p>}
            {d.roles.map((r) => <article key={r.id} className="rz-cp-role"><b>{r.title}</b><span>{r.count} {Number(r.count) === 1 ? "person" : "people"}</span><p>{r.responsibilities}</p><button type="button" onClick={() => setRole(r)}>Edit</button><button type="button" onClick={() => patch({ roles: d.roles.filter((x) => x.id !== r.id) })}>Remove</button></article>)}
            {role && (
              <div className="rz-cp-ai">
                <h2>Add an open role</h2>
                <Field label="Role title" hint="Required" error={roleErr.title}><input value={role.title} placeholder="Editor" onChange={(e) => setRole({ ...role, title: e.target.value })} /></Field>
                <Field label="Number of people" hint="Required" error={roleErr.count}><input value={role.count} onChange={(e) => setRole({ ...role, count: e.target.value })} /></Field>
                <Field label="Timing or commitment" hint="Optional"><input value={role.timing} placeholder="Approximately two days" onChange={(e) => setRole({ ...role, timing: e.target.value })} /></Field>
                <Field label="Compensation amount" error={roleErr.amount}><input value={role.amount} disabled={role.discuss} onChange={(e) => setRole({ ...role, amount: e.target.value })} /></Field>
                <div className="rz-cp-row">
                  <select aria-label="Currency" value={role.currency} onChange={(e) => setRole({ ...role, currency: e.target.value })}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select>
                  <select aria-label="Rate unit" value={role.rateUnit} onChange={(e) => setRole({ ...role, rateUnit: e.target.value })}>{RATE_UNITS.map((c) => <option key={c}>{c}</option>)}</select>
                </div>
                <label className="check"><input type="checkbox" checked={role.discuss} onChange={(e) => setRole({ ...role, discuss: e.target.checked })} /> Compensation to be discussed</label>
                <Field label="Location or remote arrangement" hint="Required" error={roleErr.location}><input value={role.location} placeholder="Remote, with collaborators in Toronto" onChange={(e) => setRole({ ...role, location: e.target.value })} /></Field>
                <Field label="Responsibilities" hint="Required. What will this person do?" error={roleErr.responsibilities}><textarea value={role.responsibilities} onChange={(e) => setRole({ ...role, responsibilities: e.target.value })} /></Field>
                <Field label="Skills or requirements" hint="Optional for drafts"><textarea value={role.skills} onChange={(e) => setRole({ ...role, skills: e.target.value })} /></Field>
                <div className="rz-cp-row"><button type="button" className="rz-pill" onClick={saveRole}>Save role</button><button type="button" className="rz-pill rz-pill--glass" onClick={() => setRole(null)}>Cancel</button></div>
              </div>
            )}
          </div>
        )}
      </>
    );
  }
  if (step === "conversation") return (
    <>
      <h1>Would you like to schedule a call with Rhozeland?</h1>
      <p className="lead">Talk through your project with the team, or go straight to review.</p>
      <div className="rz-cp-choices">
        <button type="button" aria-pressed={d.call === "schedule"} onClick={() => patch({ call: "schedule" })}><b>Schedule a call</b><span>{CALL_LINE}</span></button>
        <button type="button" aria-pressed={d.call === "skip"} onClick={() => patch({ call: "skip", slot: "" })}><b>Skip the call for now</b><span>{SKIP_LINE}</span></button>
      </div>
      {errors.call && <p role="alert">{errors.call}</p>}
      {d.call === "skip" && <p className="quiet">If you skip, your project can still be published and managed normally. You can request support or schedule a call later from your workspace.</p>}
      <Field label="Where might you need help?" hint="Optional. Select all that apply">
        <div className="rz-cp-chips">{HELP.map((h) => <button type="button" key={h} aria-pressed={d.help.includes(h)} onClick={() => patch({ help: d.help.includes(h) ? d.help.filter((x) => x !== h) : [...d.help, h] })}>{h}</button>)}</div>
      </Field>
      {d.call === "schedule" && (
        <div className="rz-cp-cal">
          <div className="rz-cp-chips">{callDays().slice(0, 10).map((k) => <button type="button" key={k} aria-pressed={day === k} onClick={() => setDay(k)}>{k.slice(5)}</button>)}</div>
          <p>Time zone: Eastern Time (ET)</p>
          <div className="rz-cp-chips">{slots.map((s) => <button type="button" key={s.toISOString()} aria-pressed={d.slot === s.toISOString()} onClick={() => patch({ slot: s.toISOString() })}>{fmtTime(s)}</button>)}</div>
          {errors.slot && <p role="alert">{errors.slot}</p>}
          {d.slot && <p>Selected time: {new Date(d.slot).toLocaleString("en-US", { timeZone: "America/New_York", dateStyle: "full", timeStyle: "short" })} ET</p>}
        </div>
      )}
    </>
  );
  if (step === "review") return (
    <>
      <h1>Review before publishing</h1>
      <p className="lead">Give supporters a clear idea of where the project is headed and one concrete way to help now. Everything else can wait.</p>
      <p>{d.title || "This project"} is private now. It becomes public when you publish.</p>
      <Field label="What's happening next?" hint="Required. Show your current phase or next milestone." error={errors.nextMilestone}>
        <input value={d.nextMilestone} placeholder="Current phase or next milestone" onChange={(e) => patch({ nextMilestone: e.target.value })} />
      </Field>
      <Field label="How can someone get involved right now?" hint="Required. Add at least one." error={errors.involve}>
        <div className="rz-cp-chips">
          {["Funding", "A perk", ...d.roles.map((r) => r.title || "Open role")].map((label) => <button type="button" key={label} aria-pressed={d.involve.includes(label)} onClick={() => patch({ involve: d.involve.includes(label) ? d.involve.filter((x) => x !== label) : [...d.involve, label] })}>{label}</button>)}
        </div>
      </Field>
      <h2>Not needed to publish</h2>
      <p className="quiet">Estimated budget, release date, and a video introduction can stay blank.</p>
    </>
  );
  const vis = hire || d.visibility !== "public";
  return (
    <>
      <h1>Confirm Project</h1>
      <p className="lead">{vis ? "Check your details and make any edits before creating your private project." : "Check what you're sharing before making your project public."}</p>
      <p>{vis ? "This project will remain private and visible only to you and people you invite." : "This project will be visible on Rhozeland after publishing."}</p>
      <ul className="rz-cp-summary">
        <li><b>Project information</b><span>{d.title || "Not added yet"}</span><span>{d.making || "Not added yet · Optional"}</span></li>
        <li><b>Planning details</b><span>{d.budgetUnsure || !d.budget ? "Estimated budget: Not decided yet · Optional" : "Budget noted privately"}</span><span>{d.estimateHelp ? "Estimate help: requested" : "Estimate help: not requested"}</span></li>
        <li><b>Open roles</b><span>{d.roles.length ? d.roles.map((r) => publicRole(r).name).join(", ") : "Not added yet · Optional"}</span></li>
        <li><b>Roadmap</b><span>{d.nextMilestone || "Your roadmap and milestones can be planned in your project workspace."}</span></li>
        <li><b>Rhozeland consultation</b><span>{d.slot ? `Requested: ${new Date(d.slot).toLocaleString("en-US", { timeZone: "America/New_York" })} ET` : "No booking confirmed · Optional"}</span>{d.help.length ? <span>Help with: {d.help.join(", ")}</span> : null}</li>
      </ul>
      {vis ? <p>Ready to create your private project? Sign in or create an account on the next screen to open your private workspace.</p> : <p>Your draft stays private until you select Publish Project.</p>}
    </>
  );
}

function Done({ kind, email, releaseId }: { kind: "brief" | "live" | "private"; email: string; releaseId: string }) {
  const workspace = releaseId ? `/workspace/${releaseId}` : "/start";
  if (kind === "brief") return (
    <section className="rz-cp-sheet">
      <h1>Brief received.</h1>
      <ol className="rz-cp-steps">
        <li><b>We review your brief</b></li>
        <li><b>You get a custom estimate</b><span>From Rhozeland through Square, sent to {email || "the email you gave us"}.</span></li>
        <li><b>Accept and pay the deposit</b><span>Full deposit upfront in Square. Work begins once it is received.</span></li>
      </ol>
      <a className="rz-pill" href={workspace}>Open project workspace</a>
    </section>
  );
  if (kind === "live") return (
    <section className="rz-cp-sheet">
      <h1>Your project is live</h1>
      <p>Your project has been successfully created and is now visible on Rhozeland.</p>
      <a className="rz-pill" href={workspace}>Open project workspace</a>
      <a className="rz-pill rz-pill--glass" href={workspace}>Raise backing for this project</a>
    </section>
  );
  return (
    <section className="rz-cp-sheet">
      <h1>Your project has been created</h1>
      <p>Your private workspace is ready. Only you and people you invite can see it. Add milestones as the project develops.</p>
      <a className="rz-pill" href={workspace}>Open project workspace</a>
    </section>
  );
}
