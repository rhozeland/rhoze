// Work with us: a four-step brief with a live moodboard. Saves through the existing public intake path; moodboard
// images go to the signed-in visitor's own private folder, so image upload asks for sign-in inline (never a popup).
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { ArrowLeft, ArrowRight, ArrowUpRight, Check, ImagePlus, Link2, Mic2, Building2, X, Instagram, Youtube, Pin } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Shell } from "@/create/shared";
import AuthModal from "@/create/AuthModal";
import { RHOZEOS_APP_BASE } from "@/create/distribution";
import { PALETTES, coverChain, type CaseStudy } from "@/create/case-study";
import { BUDGETS, EMPTY, IMAGE_TYPES, MAX_IMAGES, MAX_IMAGE_BYTES, MAX_LINKS, MAX_REFS, TIMELINES, TYPES, briefMessage, briefSchema, prefillFrom, readLink, stepErrors, type Draft, type LinkTile } from "./start-intake";
import "./start-intake.css";

const STEPS = ["Who you are", "The project", "Moodboard", "Review and send"] as const;
const KEY = "rz-start-brief";
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
type Shot = { id: string; file: File; url: string };
const LINK_ICON = { youtube: Youtube, instagram: Instagram, pinterest: Pin, link: Link2 } as const;

function Chips({ label, options, value, onPick, error, optional }: { label: string; options: readonly string[]; value: string; onPick: (v: string) => void; error?: string; optional?: boolean }) {
  return <fieldset className="rz-si-field" aria-invalid={error ? true : undefined}>
    <legend>{label}{optional && <span className="rz-mono"> Optional</span>}</legend>
    <div className="rz-si-chips">{options.map((o) => <button key={o} type="button" className="rz-si-chip" aria-pressed={value === o} onClick={() => onPick(optional && value === o ? "" : o)}>{o}</button>)}</div>
    {error && <p className="rz-si-err" role="alert">{error}</p>}
  </fieldset>;
}

export default function StartIntake() {
  const [d, setD] = useState<Draft>(() => { try { return { ...EMPTY, ...JSON.parse(sessionStorage.getItem(KEY) || "{}") }; } catch { return EMPTY; } });
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [cases, setCases] = useState<CaseStudy[]>([]);
  const [shots, setShots] = useState<Shot[]>([]);
  const [linkText, setLinkText] = useState("");
  const [over, setOver] = useState(false);
  const [uid, setUid] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  const [sent, setSent] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const set = (patch: Partial<Draft>) => setD((prev) => ({ ...prev, ...patch }));

  useEffect(() => { document.title = "Start a project | Rhozeland"; }, []);
  useEffect(() => { try { sessionStorage.setItem(KEY, JSON.stringify(d)); } catch { /* private mode: the form still works */ } }, [d]);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setUid(data.session?.user.id ?? null));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setUid(s?.user.id ?? null));
    return () => data.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    let on = true;
    fetch("/case-studies.json").then((r) => (r.ok ? r.json() : { caseStudies: [] })).then((data: { caseStudies?: CaseStudy[] }) => {
      if (!on) return;
      const list = data.caseStudies || [];
      setCases(list);
      const ref = new URLSearchParams(location.search).get("ref") || "";
      if (ref) setD((prev) => prefillFrom(list.find((c) => c.slug === ref), prev));
    }).catch(() => { /* references are optional */ });
    return () => { on = false; };
  }, []);
  useEffect(() => () => shots.forEach((s) => URL.revokeObjectURL(s.url)), []); // eslint-disable-line react-hooks/exhaustive-deps

  const titles = useMemo(() => Object.fromEntries(cases.map((c) => [c.slug, c.title])), [cases]);
  const tiles = useMemo(() => d.links.map(readLink).filter(Boolean) as LinkTile[], [d.links]);
  const refs = cases.filter((c) => d.references.includes(c.slug));
  const started = cases.find((c) => c.slug === d.ref);

  const go = (next: number) => { setStep(next); setErrors({}); setFailure(""); requestAnimationFrame(() => heading.current?.focus()); };
  const next = () => { if (step < 3) forward(); else void send(); };
  const onEnter = (e: React.KeyboardEvent) => { if (e.key === "Enter") { e.preventDefault(); forward(); } };
  const forward = () => { const e = stepErrors(step, d); setErrors(e); if (!Object.keys(e).length) go(step + 1); };

  const addLink = () => {
    const tile = readLink(linkText);
    if (!tile) return setErrors({ links: "Paste a full link starting with https://" });
    if (d.links.includes(tile.url)) return setErrors({ links: "That link is already on the board." });
    if (d.links.length >= MAX_LINKS) return setErrors({ links: `Add up to ${MAX_LINKS} links.` });
    set({ links: [...d.links, tile.url] }); setLinkText(""); setErrors({});
  };
  const addFiles = (files: FileList | File[] | null) => {
    const list = Array.from(files || []);
    const ok = list.filter((f) => IMAGE_TYPES.includes(f.type) && f.size <= MAX_IMAGE_BYTES);
    const room = Math.max(0, MAX_IMAGES - shots.length);
    setErrors(ok.length < list.length ? { images: "Use JPG, PNG or WebP images under 8 MB." } : ok.length > room ? { images: `Add up to ${MAX_IMAGES} images.` } : {});
    setShots((prev) => [...prev, ...ok.slice(0, room).map((file) => ({ id: crypto.randomUUID(), file, url: URL.createObjectURL(file) }))]);
  };
  const dropShot = (id: string) => setShots((prev) => { const s = prev.find((x) => x.id === id); if (s) URL.revokeObjectURL(s.url); return prev.filter((x) => x.id !== id); });
  const toggleRef = (slug: string) => {
    if (d.references.includes(slug)) return set({ references: d.references.filter((s) => s !== slug) });
    if (d.references.length >= MAX_REFS) return setErrors({ references: `Pick up to ${MAX_REFS} references.` });
    set({ references: [...d.references, slug] }); setErrors({});
  };

  const send = async () => {
    for (const s of [0, 1, 2]) { const e = stepErrors(s, d); if (Object.keys(e).length) { setStep(s); setErrors(e); return; } }
    setBusy(true); setFailure("");
    try {
      const images: string[] = [];
      if (uid) for (const shot of shots) {
        const ext = shot.file.type === "image/png" ? "png" : shot.file.type === "image/webp" ? "webp" : "jpg";
        const path = `${uid}/briefs/${crypto.randomUUID()}.${ext}`;
        const { error } = await supabase.storage.from("featured-submissions").upload(path, shot.file, { contentType: shot.file.type });
        if (error) throw new Error("upload");
        images.push(path);
      }
      const brief = briefSchema.parse({ ...d, budget: d.budget || undefined, palette: d.palette || undefined, ref: d.ref || undefined, images });
      const { error } = await supabase.from("intake_requests").insert({
        contact_name: brief.name, contact_email: brief.email, status: "pending",
        message: briefMessage(brief, titles), cart: [{ kind: "brief", version: 1, ...brief }],
      });
      if (error) throw new Error("save");
      try { sessionStorage.removeItem(KEY); } catch { /* nothing stored */ }
      setSent(true); requestAnimationFrame(() => heading.current?.focus());
    } catch (e) {
      setFailure((e as Error).message === "upload" ? "Your images couldn't upload. Remove them or try again." : "We couldn't send your brief. Check your connection and try again.");
    } finally { setBusy(false); }
  };

  const board = <div className="rz-si-board" aria-label="Moodboard preview">
    <div className="rz-si-tile is-vibe rz-spectral" data-palette={d.palette || "bloom"}><span className="rz-mono">{d.palette ? cap(d.palette) : "Pick a vibe"}</span><b>{d.idea || "Your idea"}</b></div>
    {shots.map((s) => <figure key={s.id} className="rz-si-tile"><img src={s.url} alt="Your moodboard image" /><button type="button" aria-label="Remove image" onClick={() => dropShot(s.id)}><X size={14} /></button></figure>)}
    {tiles.map((t) => { const Icon = LINK_ICON[t.kind]; return <figure key={t.url} className={`rz-si-tile is-link${t.thumb ? "" : " rz-spectral"}`} data-palette={t.thumb ? undefined : d.palette || "bloom"}>{t.thumb && <img src={t.thumb} alt="" loading="lazy" />}<figcaption className="rz-mono"><Icon size={14} aria-hidden />{t.label}</figcaption><button type="button" aria-label={`Remove ${t.label} link`} onClick={() => set({ links: d.links.filter((l) => l !== t.url) })}><X size={14} /></button></figure>; })}
    {refs.map((c) => { const cover = coverChain(c.youtube, c.cover).slice(-2)[0]; return <figure key={c.slug} className={`rz-si-tile is-ref${cover ? "" : " rz-spectral"}`} style={cover ? undefined : ({ "--s1": c.palette?.stops[0], "--s2": c.palette?.stops[1], "--s3": c.palette?.stops[2] } as CSSProperties)}>{cover && <img src={cover} alt="" loading="lazy" />}<figcaption className="rz-mono">More like · {c.title}</figcaption></figure>; })}
  </div>;

  return <Shell className="rz-si-shell"><div className="rz-si rz-spectral" data-palette={d.palette || "bloom"}>
    {sent ? <section className="rz-si-sheet rz-glass rz-si-done" aria-live="polite">
      <span className="rz-si-check" aria-hidden><Check size={22} /></span>
      <h1 ref={heading} tabIndex={-1}>Brief received.</h1>
      <p>We'll come back with a custom quote.</p>
      <div className="rz-si-part2 rz-spectral" data-palette="prism">
        <p className="rz-mono">Part 2</p>
        <h2>Take your project to RhozeOS</h2>
        <p>Pitch brands, rally backers and distribute.</p>
        <a className="rz-pill" href={RHOZEOS_APP_BASE} target="_blank" rel="noopener noreferrer">Open RhozeOS <ArrowUpRight aria-hidden /></a>
      </div>
      <a className="rz-pill rz-pill--glass" href="/discover.html">Back to the work</a>
    </section> : <div className="rz-si-sheet rz-glass" role="group" aria-label="Project brief">
      <header className="rz-si-head">
        <p className="rz-mono" aria-live="polite">Step {step + 1}/4 · {STEPS[step]}</p>
        <div className="rz-si-bar" role="progressbar" aria-label="Brief progress" aria-valuemin={1} aria-valuemax={4} aria-valuenow={step + 1}><i style={{ width: `${(step + 1) * 25}%` }} /></div>
        <h1 ref={heading} tabIndex={-1}>{["Work with us.", "Tell us about the project.", "Build the moodboard.", "Review and send."][step]}</h1>
        {started && step === 0 && <p className="rz-si-note">Starting from the {started.title} case study.</p>}
      </header>

      {step === 0 && <div className="rz-si-body">
        <fieldset className="rz-si-field" aria-invalid={errors.who ? true : undefined}><legend>I'm here as</legend>
          <div className="rz-si-who">{([["artist", "Artist", Mic2], ["brand", "Brand", Building2]] as const).map(([v, label, Icon]) => <button key={v} type="button" aria-pressed={d.who === v} onClick={() => set({ who: v })}><Icon size={22} strokeWidth={1.75} aria-hidden />{label}</button>)}</div>
          {errors.who && <p className="rz-si-err" role="alert">{errors.who}</p>}
        </fieldset>
        <div className="rz-si-field"><label htmlFor="si-name">Name</label><input id="si-name" onKeyDown={onEnter} autoComplete="name" maxLength={100} value={d.name} onChange={(e) => set({ name: e.target.value })} aria-invalid={errors.name ? true : undefined} aria-describedby={errors.name ? "si-name-err" : undefined} />{errors.name && <p id="si-name-err" className="rz-si-err" role="alert">{errors.name}</p>}</div>
        <div className="rz-si-field"><label htmlFor="si-email">Email</label><input id="si-email" onKeyDown={onEnter} type="email" inputMode="email" autoComplete="email" maxLength={254} value={d.email} onChange={(e) => set({ email: e.target.value })} aria-invalid={errors.email ? true : undefined} aria-describedby={errors.email ? "si-email-err" : undefined} />{errors.email && <p id="si-email-err" className="rz-si-err" role="alert">{errors.email}</p>}</div>
      </div>}

      {step === 1 && <div className="rz-si-body">
        <Chips label="Project type" options={TYPES} value={d.type} onPick={(type) => set({ type })} error={errors.type} />
        <div className="rz-si-field"><label htmlFor="si-idea">The idea, in one line</label><input id="si-idea" onKeyDown={onEnter} maxLength={200} value={d.idea} onChange={(e) => set({ idea: e.target.value })} aria-invalid={errors.idea ? true : undefined} aria-describedby="si-idea-count" /><p id="si-idea-count" className="rz-mono">{d.idea.length}/200</p>{errors.idea && <p className="rz-si-err" role="alert">{errors.idea}</p>}</div>
        <Chips label="Timeline" options={TIMELINES} value={d.timeline} onPick={(timeline) => set({ timeline })} error={errors.timeline} />
        <Chips label="Budget range" options={BUDGETS} value={d.budget} onPick={(budget) => set({ budget })} optional />
      </div>}

      {step === 2 && <div className="rz-si-body rz-si-mood">
        <div className="rz-si-inputs">
          <div className="rz-si-field"><span className="rz-si-label" id="si-drop-label">Images</span>
            <div className={`rz-si-drop${over ? " is-over" : ""}`} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); addFiles(e.dataTransfer.files); }}>
              <ImagePlus size={22} strokeWidth={1.75} aria-hidden /><p>Drop images here, or</p>
              <button type="button" className="rz-pill rz-pill--glass" aria-describedby="si-drop-label" onClick={() => picker.current?.click()}>Choose images</button>
              <input ref={picker} type="file" accept={IMAGE_TYPES.join(",")} multiple hidden onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} />
              <p className="rz-mono">JPG, PNG or WebP · up to {MAX_IMAGES}</p>
            </div>
            {errors.images && <p className="rz-si-err" role="alert">{errors.images}</p>}
            {shots.length > 0 && !uid && <div className="rz-si-signin"><p><b>Sign in to send your images.</b> Links, vibe and references send without an account; images need one so they stay private to you and the team.</p><AuthModal inline action="" intro="Your brief stays as you left it." redirectTo={`${location.origin}/start`} onClose={() => {}} onDone={() => {}} /></div>}
          </div>
          <div className="rz-si-field"><label htmlFor="si-link">Reference links</label>
            <div className="rz-si-linkrow"><input id="si-link" type="url" inputMode="url" placeholder="YouTube, Instagram or Pinterest link" maxLength={500} value={linkText} onChange={(e) => setLinkText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addLink(); } }} aria-invalid={errors.links ? true : undefined} /><button type="button" className="rz-pill rz-pill--glass" onClick={addLink}>Add</button></div>
            {errors.links && <p className="rz-si-err" role="alert">{errors.links}</p>}
          </div>
          <fieldset className="rz-si-field"><legend>The vibe</legend>
            <div className="rz-si-swatches">{PALETTES.map((p) => <button key={p} type="button" className="rz-si-swatch" data-palette={p} aria-pressed={d.palette === p} onClick={() => set({ palette: d.palette === p ? "" : p })}><i aria-hidden /><span className="rz-mono">{cap(p)}</span></button>)}</div>
          </fieldset>
          {cases.length > 0 && <fieldset className="rz-si-field"><legend>More like this</legend>
            <div className="rz-si-refs">{cases.map((c) => { const cover = coverChain(c.youtube, c.cover).slice(-2)[0]; return <button key={c.slug} type="button" aria-pressed={d.references.includes(c.slug)} onClick={() => toggleRef(c.slug)} className={cover ? "" : "rz-spectral"} style={cover ? undefined : ({ "--s1": c.palette?.stops[0], "--s2": c.palette?.stops[1], "--s3": c.palette?.stops[2] } as CSSProperties)}>{cover && <img src={cover} alt="" loading="lazy" width={160} height={90} />}<span>{c.title}</span></button>; })}</div>
            {errors.references && <p className="rz-si-err" role="alert">{errors.references}</p>}
          </fieldset>}
        </div>
        <div className="rz-si-preview"><p className="rz-mono">Live moodboard</p>{board}</div>
      </div>}

      {step === 3 && <div className="rz-si-body">
        <dl className="rz-si-summary">
          <div><dt className="rz-mono">From</dt><dd>{d.name} · {d.who === "brand" ? "Brand" : "Artist"}<br />{d.email}</dd><button type="button" onClick={() => go(0)}>Edit</button></div>
          <div><dt className="rz-mono">Project</dt><dd><b>{d.type}</b><br />{d.idea}<br />{[d.timeline, d.budget].filter(Boolean).join(" · ")}</dd><button type="button" onClick={() => go(1)}>Edit</button></div>
          <div><dt className="rz-mono">Moodboard</dt><dd>{[d.palette && `${cap(d.palette)} vibe`, shots.length && `${shots.length} image${shots.length > 1 ? "s" : ""}`, tiles.length && `${tiles.length} link${tiles.length > 1 ? "s" : ""}`, refs.length && `More like ${refs.map((c) => c.title).join(", ")}`].filter(Boolean).join(" · ") || "Nothing added"}</dd><button type="button" onClick={() => go(2)}>Edit</button></div>
        </dl>
        {board}
        {shots.length > 0 && !uid && <p className="rz-si-note">You're not signed in, so your {shots.length > 1 ? "images" : "image"} won't be sent. Go back to Moodboard to sign in, or send without them.</p>}
        <p className="rz-si-note">Every project is custom-quoted by scope and complexity. Sending a brief costs nothing.</p>
        {failure && <p className="rz-si-err" role="alert">{failure}</p>}
      </div>}

      <footer className="rz-si-foot">
        {step > 0 ? <button type="button" className="rz-pill rz-pill--glass" onClick={() => go(step - 1)}><ArrowLeft aria-hidden />Back</button> : <span />}
        <button type="button" className="rz-pill" disabled={busy} onClick={next}>{step < 3 ? <>Continue <ArrowRight aria-hidden /></> : busy ? "Sending…" : <>Send brief <ArrowRight aria-hidden /></>}</button>
      </footer>
    </div>}
  </div></Shell>;
}
