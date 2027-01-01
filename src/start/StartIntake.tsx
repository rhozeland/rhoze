// Create Project intake. One question per screen on the shared light mesh.
// The Creator Board is not part of this form.
import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Bookmark, CircleHelp, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Shell } from "@/create/shared";
import { callDays, fmtDay, fmtTime, slotsForDay } from "@/create/call-slots";
import { calendarReady } from "@/create/calendar-ready";
import { completeSentences, descriptionCount, descriptionError } from "@/lib/description-limit";
import {
  CALL_LINE, CATEGORIES, CURRENCIES, HELP, SKIP_LINE,
  briefMessage, demoDraft, publicAnswers, readSaved, stepErrors, stepsFor,
  type Draft, type StepId,
} from "./create-project-flow";
import "@/create/liquid-board.css";
import "./start-intake.css";

const KEY = "rz-create-project-v1";
const ease = [0.2, 0.8, 0.2, 1] as const;

export default function StartIntake() {
  const demoBoot = useMemo(() => {
    // Demo briefs stay on the local server. Production visitors always start a real brief.
    if (!import.meta.env.DEV) return null;
    const q = new URLSearchParams(location.search);
    const kind = q.get("demo");
    if (kind === "pending" || kind === "approved" || kind === "complete") return { draft: demoDraft("create"), index: 0, done: kind as "pending" | "approved" | "complete" };
    if (kind !== "create" && kind !== "hire") return null;
    const draft = demoDraft(kind);
    const steps = stepsFor(draft);
    const wanted = q.get("step") as StepId | null;
    const index = wanted && steps.includes(wanted) ? steps.indexOf(wanted) : 0;
    return { draft, index, done: "" as const };
  }, []);
  const saved = useMemo(() => demoBoot ?? (function () {
    try {
      const base = readSaved(localStorage.getItem(KEY));
      // Homepage starter writes the first answers here, then this flow continues them.
      const raw = sessionStorage.getItem("rz-home-start");
      if (!raw) return { ...base, done: "" as const };
      const home = JSON.parse(raw) as { make?: string; when?: string; budget?: string; amount?: string; name?: string; email?: string };
      sessionStorage.removeItem("rz-home-start");
      const category = home.make === "Film" ? "Film & Video" : home.make === "Campaign" ? "Brand campaigns" : home.make === "Merch" ? "Fashion" : "";
      const draft = {
        ...base.draft,
        title: base.draft.title || home.make || "",
        creatorName: home.name || base.draft.creatorName,
        making: base.draft.making || [home.make, home.when, home.budget].filter(Boolean).join(". "),
        categories: category ? [category] : base.draft.categories,
        timing: home.when || base.draft.timing,
        budget: home.amount || base.draft.budget,
        budgetUnsure: home.budget === "Not sure",
      };
      if (home.email) sessionStorage.setItem("rz-home-email", home.email);
      localStorage.setItem(KEY, JSON.stringify({ draft, index: 0, flow: 2 }));
      return { draft, index: 0, done: "" as const };
    } catch { return { ...readSaved(null), done: "" as const }; }
  })(), [demoBoot]);
  const sentPath = typeof location !== "undefined" && (location.pathname.includes("brief-sent") || location.hash.includes("brief-sent"));
  const [d, setD] = useState<Draft>(saved.draft);
  const [index, setIndex] = useState(saved.index);
  const [ideaPart, setIdeaPart] = useState<"title" | "making">(saved.draft.title.trim() && saved.draft.making.trim() ? "making" : saved.draft.title.trim() && !saved.draft.making.trim() ? "making" : "title");
  const [dir, setDir] = useState(1);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [help, setHelp] = useState(false);
  const [day, setDay] = useState(() => callDays()[0] || "");
  const [busySlots, setBusySlots] = useState<string[]>([]);
  const [calReady, setCalReady] = useState<boolean | null>(null);
  const [sessionEmail, setSessionEmail] = useState("");
  const [uid, setUid] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<"pending" | "approved" | "complete" | "">(saved.done || (sentPath ? "pending" : ""));
  const [releaseId, setReleaseId] = useState("");
  const [ai, setAi] = useState("");
  const reduce = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const submitting = useRef(false);

  const steps = stepsFor(d);
  const step = steps[Math.min(index, steps.length - 1)];
  const hire = d.intent === "hire";
  const screen = step === "idea" ? `idea-${ideaPart}` : step;
  const submitAfterSignIn = typeof location !== "undefined" && new URLSearchParams(location.search).get("submit") === "1";

  useEffect(() => {
    document.documentElement.classList.add("rz-start");
    // Start is one screen. A restored or footer scroll must not hide the question.
    if (typeof history !== "undefined" && "scrollRestoration" in history) history.scrollRestoration = "manual";
    window.scrollTo(0, 0);
    return () => document.documentElement.classList.remove("rz-start");
  }, []);
  useEffect(() => { if (!demoBoot) localStorage.setItem(KEY, JSON.stringify({ draft: d, index, flow: 2 })); }, [d, index, demoBoot]);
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
  useEffect(() => {
    // Hide times that are already booked. An empty list would offer taken slots.
    supabase.rpc("list_busy_slots").then(({ data }) => setBusySlots((data || []).map((b: { slot_start: string }) => b.slot_start)));
    calendarReady().then(setCalReady);
  }, []);
  useEffect(() => {
    if (!submitAfterSignIn || !uid || done || demoBoot) return;
    void finish();
  }, [submitAfterSignIn, uid]);

  const patch = (p: Partial<Draft>) => setD((cur) => ({ ...cur, ...p }));
  const go = (next: number) => {
    const errs = stepErrors(step, d);
    if (next > index && Object.keys(errs).length) { setErrors(errs); return; }
    setErrors({});
    setDir(next > index ? 1 : -1);
    const clamped = Math.max(0, Math.min(steps.length - 1, next));
    if (steps[clamped] === "idea") setIdeaPart(next < index ? "making" : "title");
    setIndex(clamped);
  };
  const advance = () => {
    if (step === "idea" && ideaPart === "title") {
      if (!d.title.trim()) { setErrors({ title: "Name your project." }); return; }
      setErrors({});
      setDir(1);
      setIdeaPart("making");
      return;
    }
    go(index + 1);
  };
  const retreat = () => {
    if (step === "idea" && ideaPart === "making") {
      setErrors({});
      setDir(-1);
      setIdeaPart("title");
      return;
    }
    go(index - 1);
  };

  const suggest = async () => {
    const { data, error } = await supabase.functions.invoke("release-brief", { body: { title: d.title || "Project", project_type: "artist", seed: d.making } });
    if (error || !data?.text && !data?.brief) { setAi(d.making); return; }
    setAi(completeSentences(String(data.text || data.brief || data.description || "")));
  };

  const finish = async () => {
    if (demoBoot) {
      setDone("pending");
      return;
    }
    if (!uid) {
      localStorage.setItem(KEY, JSON.stringify({ draft: d, index, flow: 2 }));
      location.assign("/auth?redirect=" + encodeURIComponent("/start?submit=1"));
      return;
    }
    // A draft saved on this device before the limit can still be longer.
    if (descriptionError(d.making)) { setErrors({ form: descriptionError(d.making) }); return; }
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true); setErrors({});
    const token = localStorage.getItem("rz_release_token") || crypto.randomUUID().replace(/-/g, "") + crypto.randomUUID().replace(/-/g, "").slice(0, 8);
    localStorage.setItem("rz_release_token", token);
    const email = sessionEmail || sessionStorage.getItem("rz-home-email") || "";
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
      publish: false,
    };
    const { data, error } = await supabase.rpc("rz_finalize_project" as never, { p_token: token, p_data: payload } as never);
    setBusy(false);
    if (error || !data) { submitting.current = false; setErrors({ form: "We couldn't save this yet. Your draft is still on this device." }); return; }
    const id = String((data as { release_id?: string }).release_id || data);
    setReleaseId(id);
    if (d.slot && d.slot !== "request") {
      // Tie the chosen time to this project. Calendar sync is optional.
      const booked = await supabase.rpc("book_project_call", { _release_id: id, _slot_start: d.slot, _pay_with_credits: false });
      await supabase.functions.invoke("google-calendar-book", { body: { release_id: id, booking_id: booked.data } }).catch(() => null);
    }
    localStorage.removeItem(KEY);
    // The brief is saved. Open the workspace so the client can keep shaping it while Rhozeland reviews.
    location.assign(`/workspace/${id}`);
  };

  // Show every open business-hour slot. A phone must not hide later times.
  const slots = day ? slotsForDay(day, busySlots) : [];
  const canBack = !(index === 0 && ideaPart === "title");
  useEffect(() => {
    // Native times do not wait on Google Calendar. A Meet link is added later if Calendar is connected.
    if (d.call !== "schedule" || !slots.length) return;
    if (!slots.some((s) => s.toISOString() === d.slot)) patch({ slot: slots[0].toISOString() });
  }, [d.call, d.slot, day, slots.map((s) => s.toISOString()).join("|")]);

  return (
    <Shell className="rz-lab rz-start">
      <div className="rz-start-stage">
        {done ? <Done kind={done} draft={d} releaseId={releaseId} /> : (
          <>
            <div className="rz-start-bar">
              <button type="button" className="rz-start-back" onClick={retreat} disabled={!canBack}>Back</button>
              <div className="rz-start-tools">
                <button type="button" className="rz-start-icon" aria-label="Save draft" onClick={() => { localStorage.setItem(KEY, JSON.stringify({ draft: d, index, flow: 2 })); }}><Bookmark size={18} /></button>
                <button type="button" className="rz-start-icon" aria-label="Help" onClick={() => setHelp(true)}><CircleHelp size={18} /></button>
                <a className="rz-start-icon" href="/discover.html" aria-label="Exit"><X size={18} /></a>
              </div>
            </div>
            <AnimatePresence mode="wait" custom={dir}>
              <motion.section
                key={screen}
                custom={dir}
                initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.86, filter: "blur(16px)" }}
                animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
                exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.84, filter: "blur(18px)" }}
                transition={{ duration: reduce ? 0.01 : 0.55, ease }}
              >
                {/* The call step needs the calendar probe, or the page crashes before any times show. */}
                <StepBody step={step} ideaPart={ideaPart} d={d} hire={hire} errors={errors} patch={patch} day={day} setDay={setDay} slots={slots} suggest={suggest} ai={ai} setAi={setAi} onAdvance={advance} calReady={calReady} />
                {errors.form && <p className="rz-start-error" role="alert">{errors.form}</p>}
                {step === "confirm" && (
                  <button type="button" className="rz-start-next" disabled={busy} onClick={finish}>
                    {busy ? "Saving" : "Submit"}
                  </button>
                )}
              </motion.section>
            </AnimatePresence>
          </>
        )}
        {help && (
          <div className="rz-modal-back" onClick={() => setHelp(false)}>
            <div className="rz-modal" onClick={(e) => e.stopPropagation()}>
              <h2>Help</h2>
              <p>You can leave a field blank when it says optional. Rhozeland reviews the brief before the workspace opens.</p>
              <a className="rz-pill" href="mailto:collab@rhozeland.com">collab@rhozeland.com</a>
              <button type="button" className="ghost" onClick={() => setHelp(false)}>Close</button>
            </div>
          </div>
        )}
      </div>
    </Shell>
  );
}

function StepBody(props: {
  step: StepId; ideaPart: "title" | "making"; d: Draft; hire: boolean; errors: Record<string, string>; patch: (p: Partial<Draft>) => void;
  day: string; setDay: (s: string) => void; slots: Date[];
  suggest: () => void; ai: string; setAi: (s: string) => void; onAdvance: () => void;
  calReady: boolean | null;
}) {
  const { step, ideaPart, d, hire, errors, patch, day, setDay, slots, suggest, ai, setAi, onAdvance, calReady } = props;
  if (step === "idea" && ideaPart === "title") return (
    <>
      <h1 className="rz-start-title">Start a project.<em>Tell us the name.</em></h1>
      <a className="rz-start-skip" href="/session">Book a content session</a>
      <label className={`rz-start-ask${d.title.trim() ? " is-filled" : ""}`}>
        <input aria-label="Project name" autoFocus value={d.title} placeholder="your project" maxLength={120} onChange={(e) => patch({ title: e.target.value })} onKeyDown={(e) => { if (e.key === "Enter") onAdvance(); }} />
      </label>
      <input className="rz-start-quiet" value={d.creatorName} placeholder="your name, optional" maxLength={100} onChange={(e) => patch({ creatorName: e.target.value })} />
      {errors.title && <p className="rz-start-error" role="alert">{errors.title}</p>}
      {d.title.trim() && <button type="button" className="rz-start-next" onClick={onAdvance}>Okay, next</button>}
    </>
  );
  if (step === "idea") return (
    <>
      <h1 className="rz-start-title">Tell us what you're making.<em>A few sentences is enough.</em></h1>
      <label className={`rz-start-ask${d.making.trim() ? " is-filled" : ""}`}>
        <textarea aria-label="What are you creating, and what do you hope to achieve?" autoFocus value={d.making} placeholder="your idea" aria-invalid={!!descriptionError(d.making)} rows={2} onChange={(e) => patch({ making: e.target.value })} />
      </label>
      <p className="rz-start-count">{descriptionCount(d.making)} characters</p>
      <div className="rz-start-chips">{CATEGORIES.map((c) => <button type="button" key={c} aria-pressed={d.categories.includes(c)} onClick={() => patch({ categories: d.categories.includes(c) ? d.categories.filter((x) => x !== c) : [...d.categories, c] })}>{c}</button>)}</div>
      <button type="button" className="rz-start-skip" onClick={suggest}>Refine with AI</button>
      {ai && (
        <div>
          <p className="rz-start-ai">{ai}</p>
          <button type="button" className="rz-start-next" onClick={() => { patch({ making: ai }); setAi(""); }}>Use suggestion</button>
          <button type="button" className="rz-start-skip" onClick={() => setAi("")}>Keep my original</button>
        </div>
      )}
      {(descriptionError(d.making) || (!d.making.trim() && errors.making)) && <p className="rz-start-error" role="alert">{descriptionError(d.making) || errors.making}</p>}
      {d.making.trim() && <button type="button" className="rz-start-next" onClick={onAdvance}>Okay, next</button>}
    </>
  );
  if (step === "details") return (
    <>
      <h1 className="rz-start-title">What do you know so far?<em>{hire ? "A budget, if you have one." : "A rough estimate is fine."}</em></h1>
      <label className={`rz-start-ask is-budget${d.budget.trim() || d.budgetUnsure ? " is-filled" : ""}`}>
        <span className="rz-start-mark" aria-hidden="true">$</span>
        <input aria-label="Estimated budget" inputMode="decimal" value={d.budgetUnsure ? "" : d.budget} disabled={d.budgetUnsure} placeholder="your budget" style={{ width: `${Math.max(6, (d.budgetUnsure || !d.budget ? "your budget" : d.budget).length)}ch` }} onChange={(e) => patch({ budget: e.target.value, budgetUnsure: false })} onKeyDown={(e) => { if (e.key === "Enter") onAdvance(); }} />
      </label>
      <div className="rz-start-chips">{CURRENCIES.map((c) => <button type="button" key={c} aria-pressed={d.currency === c} onClick={() => patch({ currency: c })}>{c}</button>)}</div>
      <button type="button" className="rz-start-skip" onClick={() => patch({ budgetUnsure: !d.budgetUnsure, budget: d.budgetUnsure ? d.budget : "" })}>{d.budgetUnsure ? "Add a budget" : "Not sure yet"}</button>
      {(d.budget.trim() || d.budgetUnsure) ? <button type="button" className="rz-start-next" onClick={onAdvance}>Okay, next</button> : <button type="button" className="rz-start-skip" onClick={onAdvance}>Skip for now</button>}
    </>
  );
  if (step === "conversation") return (
    <>
      <h1 className="rz-start-title">Would you like a call?<em>Talk it through, or go straight to review.</em></h1>
      <div className="rz-start-choices">
        <button type="button" className="rz-start-choice" aria-pressed={d.call === "schedule"} onClick={() => patch({ call: "schedule" })}><b>Schedule a call</b><span>{CALL_LINE}</span></button>
        <button type="button" className="rz-start-choice" aria-pressed={d.call === "skip"} onClick={() => patch({ call: "skip", slot: "" })}><b>Skip the call for now</b><span>{SKIP_LINE}</span></button>
      </div>
      {errors.call && <p className="rz-start-error" role="alert">{errors.call}</p>}
      {/* Help chips sit in their own labeled group, so they do not look like leftover calendar controls. */}
      <p className="rz-start-skip" style={{ cursor: "default" }}>What do you need help with?</p>
      <div className="rz-start-chips">{HELP.map((h) => <button type="button" key={h} aria-pressed={d.help.includes(h)} onClick={() => patch({ help: d.help.includes(h) ? d.help.filter((x) => x !== h) : [...d.help, h] })}>{h}</button>)}</div>
      {d.call === "schedule" && (
        <div className="rz-start-book">
          <p className="rz-start-skip" style={{ cursor: "default" }}>Day</p>
          {/* Days wrap on a phone, so no date is clipped. */}
          <div className="rz-start-chips rz-start-days">{callDays().slice(0, 10).map((k) => <button type="button" key={k} aria-pressed={day === k} onClick={() => { setDay(k); patch({ slot: "" }); }}>{fmtDay(k)}</button>)}</div>
          <p className="rz-start-skip" style={{ cursor: "default" }}>Time, Toronto</p>
          {/* Every open time stays visible. Later chips wrap instead of hiding. */}
          <div className="rz-start-chips rz-start-times">{slots.map((s) => <button type="button" key={s.toISOString()} aria-pressed={d.slot === s.toISOString()} onClick={() => patch({ slot: s.toISOString() })}>{fmtTime(s)}</button>)}</div>
          {slots.length === 0 && (
            <div className="rz-start-empty">
              <b>No open times this day</b>
              <span>Pick another day, or request a call and Rhozeland will reply with a time.</span>
            </div>
          )}
          {slots.length === 0 && (
            <button type="button" className="rz-start-choice" aria-pressed={d.slot === "request"} onClick={() => patch({ slot: "request" })}><b>Request a call</b><span>Rhozeland will reply with a time.</span></button>
          )}
          {calReady === false && <p className="rz-start-skip" style={{ cursor: "default" }}>The booking is saved. Rhozeland will send the join details.</p>}
          {errors.slot && <p className="rz-start-error" role="alert">{errors.slot}</p>}
        </div>
      )}
      {d.call && (d.call === "skip" || d.slot) && <button type="button" className="rz-start-next" onClick={onAdvance}>Okay, next</button>}
    </>
  );
  if (step === "review") return (
    <>
      <h1 className="rz-start-title">Review before publishing.<em>What happens next?</em></h1>
      <label className="rz-start-ask">
        <input aria-label="What's happening next?" value={d.nextMilestone} placeholder="next milestone" onChange={(e) => patch({ nextMilestone: e.target.value })} />
      </label>
      <div className="rz-start-chips">
        {["Funding", "A perk", ...d.roles.map((r) => r.title || "Open role")].map((label) => <button type="button" key={label} aria-pressed={d.involve.includes(label)} onClick={() => patch({ involve: d.involve.includes(label) ? d.involve.filter((x) => x !== label) : [...d.involve, label] })}>{label}</button>)}
      </div>
      {errors.nextMilestone && <p className="rz-start-error" role="alert">{errors.nextMilestone}</p>}
      {errors.involve && <p className="rz-start-error" role="alert">{errors.involve}</p>}
      <button type="button" className="rz-start-next" onClick={onAdvance}>Okay, next</button>
    </>
  );
  return (
    <>
      <h1 className="rz-start-title">Confirm Project.<em>Check this before it goes to Rhozeland.</em></h1>
      <ul className="rz-start-recap">
        <li><b>Project</b><span>{d.title || "Not added yet"}</span><span>{d.making || "Not added yet"}</span></li>
        <li><b>Budget</b><span>{d.budgetUnsure || !d.budget ? "Not decided yet" : `${d.currency} ${d.budget}`}</span></li>
        <li><b>Call</b><span>{d.slot === "request" ? "Call requested" : d.slot ? `${new Date(d.slot).toLocaleString("en-US", { timeZone: "America/Toronto" })} Toronto` : "No call requested"}</span></li>
      </ul>
      <p className="rz-start-skip" style={{ cursor: "default" }}>This stays private until Rhozeland approves it.</p>
    </>
  );
}

function Done({ kind, draft, releaseId }: { kind: "pending" | "approved" | "complete"; draft: Draft; releaseId: string }) {
  const workspace = releaseId ? `/workspace/${releaseId}` : (import.meta.env.DEV ? "/workspace/preview?demo=pending" : "/dashboard");
  if (kind === "approved") return (
    <section className="rz-start-done">
      <div className="rz-start-check" aria-hidden="true">✓</div>
      <h1>Approved.<em>The workspace is open.</em></h1>
      <p>You and Rhozeland now share one project workspace.</p>
      <a className="rz-start-next" href={releaseId ? workspace : (import.meta.env.DEV ? "/workspace/preview?demo=approved" : "/dashboard")}>Open Project Workspace</a>
    </section>
  );
  if (kind === "complete") return (
    <section className="rz-start-done">
      <div className="rz-start-check" aria-hidden="true">✓</div>
      <h1>This project is complete.</h1>
      <a className="rz-start-next" href={import.meta.env.DEV ? "/workspace/preview?demo=complete" : "/dashboard"}>Open the finished workspace</a>
    </section>
  );
  return (
    <section className="rz-start-done">
      <div className="rz-start-check" aria-hidden="true">✓</div>
      <h1>Submission accepted.<em>We'll be in touch shortly.</em></h1>
      <p>Rhozeland reviews this brief before the shared workspace opens.</p>
      <ul className="rz-start-recap">
        <li><b>project</b><span>{draft.title || "Your project"}</span></li>
        <li><b>budget</b><span>{draft.budgetUnsure || !draft.budget ? "Not decided yet" : `${draft.currency} ${draft.budget}`}</span></li>
      </ul>
      {/* After the brief is in, the next step is the waiting project, not a blank dashboard. */}
      <a className="rz-start-next" href={workspace}>{releaseId || import.meta.env.DEV ? "Open your brief" : "Open dashboard"}</a>
    </section>
  );
}
