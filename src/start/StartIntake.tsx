// Work with us: one question per slide, with a live SmartBoard (mood board). Saves through the existing public intake path; SmartBoard
// images go to the signed-in visitor's own private folder, so image upload asks for sign-in inline (never a popup).
import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, ArrowUpRight, Check, ImagePlus, Link2, Mic2, Building2, X, Instagram, Youtube, Pin } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Shell } from "@/create/shared";
import AuthModal from "@/create/AuthModal";
import { RHOZEOS_APP_BASE } from "@/create/distribution";
import { PALETTES, coverChain, type CaseStudy } from "@/create/case-study";
import { BUDGETS, IMAGE_TYPES, MAX_IMAGES, MAX_IMAGE_BYTES, MAX_LINKS, MAX_REFS, REVIEW, SLIDES, TIMELINES, TYPES, briefMessage, briefPitchUrl, briefSchema, prefillFrom, readLink, readSaved, slideErrors, slideIndex, type Draft, type LinkTile, type SlideKey } from "./start-intake";
import "./start-intake.css";

const PARTS = ["Who you are", "The project", "SmartBoard (Mood Board)", "Review and send"] as const;
const KEY = "rz-start-brief-v2";
const AUTO_MS = 250;
const pad = (n: number) => String(n).padStart(2, "0");
type Shot = { id: string; file: File; url: string };
const LINK_ICON = { youtube: Youtube, instagram: Instagram, pinterest: Pin, link: Link2 } as const;
const ASK: Record<SlideKey, [string, string]> = {
  who: ["Who are you here as?", "Pick one · it moves on by itself"],
  name: ["What's your name?", "Enter to continue"],
  email: ["Where can we reach you?", "Your custom quote comes to this email"],
  type: ["What are we making?", "Pick one"],
  idea: ["What's the idea?", "A line or two · Shift+Enter for a new line"],
  timeline: ["When do you need it?", "Pick one"],
  budget: ["Do you have a budget range?", "Optional · Enter to skip"],
  palette: ["What's the vibe?", "Optional · pick a palette"],
  references: ["Any of our work like it?", `Optional · pick up to ${MAX_REFS}`],
  links: ["SmartBoard (Mood Board)", "Drop links and images that show the look and feel. This becomes your SmartBoard on RhozeOS."],
  images: ["Add images to your SmartBoard?", `Optional · JPG, PNG or WebP · up to ${MAX_IMAGES}`],
  review: ["Review and send.", "Sending a brief costs nothing"],
};

export default function StartIntake() {
  const saved = useMemo(() => { try { return readSaved(localStorage.getItem(KEY)); } catch { return readSaved(null); } }, []);
  const [d, setD] = useState<Draft>(saved.draft);
  const [nav, setNav] = useState({ i: saved.slide, prev: -1, dir: 1, n: 0 });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [cases, setCases] = useState<CaseStudy[]>([]);
  const [shots, setShots] = useState<Shot[]>([]);
  const [linkText, setLinkText] = useState("");
  const [over, setOver] = useState(false);
  const [uid, setUid] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  const [sent, setSent] = useState(false);
  const [editing, setEditing] = useState(false); // arrived from an Edit link: the next step returns to review
  const draft = useRef(d);
  const stage = useRef<HTMLDivElement>(null);
  const done = useRef<HTMLHeadingElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const timer = useRef<number>();
  const step = nav.i;
  const slide = SLIDES[step];
  const set = (patch: Partial<Draft>) => { draft.current = { ...draft.current, ...patch }; setD(draft.current); };

  useEffect(() => { document.title = "Start a project | Rhozeland"; }, []);
  useEffect(() => { draft.current = d; }, [d]);
  useEffect(() => { if (sent) return; try { localStorage.setItem(KEY, JSON.stringify({ draft: d, slide: step })); } catch { /* private mode: the form still works */ } }, [d, step, sent]);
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
  useEffect(() => () => { window.clearTimeout(timer.current); shots.forEach((s) => URL.revokeObjectURL(s.url)); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // Focus follows the slide: the first field (or the chosen chip) of the slide that just came in.
  useEffect(() => {
    if (!nav.n) return;
    const root = stage.current?.querySelector<HTMLElement>("[data-current]");
    const target = root?.querySelector<HTMLElement>("input:not([hidden]),textarea,[aria-pressed=true]") || root?.querySelector<HTMLElement>("button,[tabindex]");
    target?.focus({ preventScroll: true });
    if (stage.current && stage.current.getBoundingClientRect().top < 0) stage.current.scrollIntoView({ block: "start" });
  }, [nav.n]);
  useEffect(() => { if (sent) done.current?.focus(); }, [sent]);

  const titles = useMemo(() => Object.fromEntries(cases.map((c) => [c.slug, c.title])), [cases]);
  const tiles = useMemo(() => d.links.map(readLink).filter(Boolean) as LinkTile[], [d.links]);
  const refs = cases.filter((c) => d.references.includes(c.slug));
  const started = cases.find((c) => c.slug === d.ref);

  const go = (next: number, edit = false) => {
    window.clearTimeout(timer.current);
    setErrors({}); setFailure(""); setEditing(edit);
    setNav((p) => (p.i === next ? p : { i: next, prev: p.i, dir: next > p.i ? 1 : -1, n: p.n + 1 }));
  };
  const addLink = () => {
    const tile = readLink(linkText);
    if (!tile) { setErrors({ links: "Paste a full link starting with https://" }); return false; }
    if (d.links.includes(tile.url)) { setErrors({ links: "That link is already on the board." }); return false; }
    if (d.links.length >= MAX_LINKS) { setErrors({ links: `Add up to ${MAX_LINKS} links.` }); return false; }
    set({ links: [...d.links, tile.url] }); setLinkText(""); setErrors({});
    return true;
  };
  const forward = () => {
    if (step === REVIEW) return void send();
    if (slide.key === "links" && linkText.trim() && !addLink()) return;
    const e = slideErrors(step, draft.current);
    setErrors(e);
    if (!Object.keys(e).length) go(editing ? REVIEW : step + 1);
  };
  const back = () => { if (step > 0) go(step - 1); };
  /** A chip answer: save it, then move on by itself after a beat. */
  const pick = (patch: Partial<Draft>, advance: boolean) => {
    set(patch); setErrors({});
    window.clearTimeout(timer.current);
    if (advance) timer.current = window.setTimeout(forward, AUTO_MS);
  };
  const onKey = (e: KeyboardEvent) => {
    if (busy || (e.target as HTMLElement).closest(".rz-si-signin")) return;
    if (e.key === "Escape") { e.preventDefault(); back(); return; }
    if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
    const el = e.target as HTMLElement;
    if (el.closest("button,a")) return; // buttons and links keep their own Enter
    e.preventDefault();
    if (el.id === "si-link" && linkText.trim()) { addLink(); return; }
    forward();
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
    for (let i = 0; i < REVIEW; i++) { const e = slideErrors(i, draft.current); if (Object.keys(e).length) { go(i, true); setErrors(e); return; } }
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
      void supabase.functions.invoke("submit-public-lead", { body: { source: "start", name: brief.name, email: brief.email, message: briefMessage(brief, titles), fields: { type: brief.type, idea: brief.idea, timeline: brief.timeline, budget: brief.budget || "", palette: brief.palette || "", references: brief.references, ref: brief.ref || "" } } }).catch(() => { /* the brief is already saved; RhozeOS still opens from the link */ });
      try { localStorage.removeItem(KEY); } catch { /* nothing stored */ }
      setSent(true);
    } catch (e) {
      setFailure((e as Error).message === "upload" ? "Your images couldn't upload. Remove them or try again." : "We couldn't send your brief. Check your connection and try again.");
    } finally { setBusy(false); }
  };

  const board = <div className="rz-si-board" aria-label="SmartBoard preview">
    <div className="rz-si-tile is-vibe rz-spectral" data-palette={d.palette || "bloom"}><span className="rz-mono">Look</span><b>{d.idea || "Your idea"}</b></div>
    {shots.map((s) => <figure key={s.id} className="rz-si-tile"><img src={s.url} alt="Your SmartBoard image" /><button type="button" aria-label="Remove image" onClick={() => dropShot(s.id)}><X size={14} /></button></figure>)}
    {tiles.map((t) => { const Icon = LINK_ICON[t.kind]; return <figure key={t.url} className={`rz-si-tile is-link${t.thumb ? "" : " rz-spectral"}`} data-palette={t.thumb ? undefined : d.palette || "bloom"}>{t.thumb && <img src={t.thumb} alt="" loading="lazy" />}<figcaption className="rz-mono"><Icon size={14} aria-hidden />{t.label}</figcaption><button type="button" aria-label={`Remove ${t.label} link`} onClick={() => set({ links: d.links.filter((l) => l !== t.url) })}><X size={14} /></button></figure>; })}
    {refs.map((c) => { const cover = coverChain(c.youtube, c.cover).slice(-2)[0]; return <figure key={c.slug} className={`rz-si-tile is-ref${cover ? "" : " rz-spectral"}`} style={cover ? undefined : ({ "--s1": c.palette?.stops[0], "--s2": c.palette?.stops[1], "--s3": c.palette?.stops[2] } as CSSProperties)}>{cover && <img src={cover} alt="" loading="lazy" />}<figcaption className="rz-mono">More like · {c.title}</figcaption></figure>; })}
  </div>;

  const err = (key: string) => errors[key] && <p id={`si-${key}-err`} className="rz-si-err" role="alert">{errors[key]}</p>;
  const chips = (key: "type" | "timeline" | "budget", options: readonly string[], optional = false) => <div className="rz-si-chips" role="group" aria-labelledby={`si-q-${key}`}>
    {options.map((o) => <button key={o} type="button" className="rz-si-chip" aria-pressed={d[key] === o} onClick={() => { const off = optional && d[key] === o; pick({ [key]: off ? "" : o }, !off); }}>{o}</button>)}
  </div>;
  const answer = (key: SlideKey): ReactNode => {
    switch (key) {
      case "who": return <div className="rz-si-who" role="group" aria-labelledby="si-q-who">{([["artist", "Artist", Mic2], ["brand", "Brand", Building2]] as const).map(([v, label, Icon]) => <button key={v} type="button" aria-pressed={d.who === v} onClick={() => pick({ who: v }, true)}><Icon size={22} strokeWidth={1.75} aria-hidden />{label}</button>)}</div>;
      case "name": return <input id="si-name" className="rz-si-big" aria-labelledby="si-q-name" autoComplete="name" maxLength={100} value={d.name} onChange={(e) => set({ name: e.target.value })} aria-invalid={errors.name ? true : undefined} aria-describedby={errors.name ? "si-name-err" : undefined} />;
      case "email": return <input id="si-email" className="rz-si-big" aria-labelledby="si-q-email" type="email" inputMode="email" autoComplete="email" maxLength={254} value={d.email} onChange={(e) => set({ email: e.target.value })} aria-invalid={errors.email ? true : undefined} aria-describedby={errors.email ? "si-email-err" : undefined} />;
      case "type": return chips("type", TYPES);
      case "idea": return <><textarea id="si-idea" className="rz-si-big" aria-labelledby="si-q-idea" rows={3} maxLength={200} value={d.idea} onChange={(e) => set({ idea: e.target.value })} aria-invalid={errors.idea ? true : undefined} aria-describedby="si-idea-count" /><p id="si-idea-count" className="rz-mono">{d.idea.length}/200</p></>;
      case "timeline": return chips("timeline", TIMELINES);
      case "budget": return chips("budget", BUDGETS, true);
      case "palette": return <div className="rz-si-swatches" role="group" aria-labelledby="si-q-palette">{PALETTES.map((p) => <button key={p} type="button" className="rz-si-swatch" data-palette={p} aria-label="Color" aria-pressed={d.palette === p} onClick={() => { const off = d.palette === p; pick({ palette: off ? "" : p }, !off); }}><i aria-hidden /></button>)}</div>;
      case "references": return cases.length ? <div className="rz-si-refs" role="group" aria-labelledby="si-q-references">{cases.map((c) => { const cover = coverChain(c.youtube, c.cover).slice(-2)[0]; return <button key={c.slug} type="button" aria-pressed={d.references.includes(c.slug)} onClick={() => toggleRef(c.slug)} className={cover ? "" : "rz-spectral"} style={cover ? undefined : ({ "--s1": c.palette?.stops[0], "--s2": c.palette?.stops[1], "--s3": c.palette?.stops[2] } as CSSProperties)}>{cover && <img src={cover} alt="" loading="lazy" width={160} height={90} />}<span>{c.title}</span></button>; })}</div> : <p className="rz-si-note">Our case studies couldn't load. Continue, or paste a link on the next slide.</p>;
      case "links": return <div className="rz-si-linkrow"><input id="si-link" aria-labelledby="si-q-links" type="url" inputMode="url" placeholder="Paste a link" maxLength={500} value={linkText} onChange={(e) => setLinkText(e.target.value)} aria-invalid={errors.links ? true : undefined} aria-describedby={errors.links ? "si-links-err" : undefined} /><button type="button" className="rz-pill rz-pill--glass" onClick={addLink}>Add</button></div>;
      case "images": return <>
        <div className={`rz-si-drop${over ? " is-over" : ""}`} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); addFiles(e.dataTransfer.files); }}>
          <ImagePlus size={22} strokeWidth={1.75} aria-hidden /><p>Drop images here, or</p>
          <button type="button" className="rz-pill rz-pill--glass" aria-describedby="si-q-images" onClick={() => picker.current?.click()}>Choose images</button>
          <input ref={picker} type="file" accept={IMAGE_TYPES.join(",")} multiple hidden onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} />
        </div>
        {shots.length > 0 && !uid && <div className="rz-si-signin"><p><b>Sign in to send your images.</b> Links, vibe and references send without an account; images need one so they stay private to you and the team.</p><AuthModal inline action="" intro="Your brief stays as you left it." redirectTo={`${location.origin}/start`} onClose={() => {}} onDone={() => {}} /></div>}
      </>;
      case "review": {
        const rows: [SlideKey, string, ReactNode][] = [
          ["who", "Here as", d.who === "brand" ? "Brand" : "Artist"], ["name", "Name", d.name], ["email", "Email", d.email],
          ["type", "Project", d.type], ["idea", "Idea", d.idea], ["timeline", "Timeline", d.timeline], ["budget", "Budget", d.budget || "Not set"],
          ["palette", "Vibe", d.palette ? "Chosen" : "Not set"], ["references", "More like", refs.map((c) => c.title).join(", ") || "None picked"],
          ["links", "SmartBoard links", tiles.length ? `${tiles.length} link${tiles.length > 1 ? "s" : ""}` : "None added"], ["images", "SmartBoard images", shots.length ? `${shots.length} image${shots.length > 1 ? "s" : ""}` : "None added"],
        ];
        return <>
          <dl className="rz-si-summary">{rows.map(([key, label, value]) => <div key={key}><dt className="rz-mono">{label}</dt><dd>{value}</dd><button type="button" aria-label={`Edit ${label.toLowerCase()}`} onClick={() => go(slideIndex(key), true)}>Edit</button></div>)}</dl>
          <p className="rz-mono">Your SmartBoard</p>
          {board}
          {shots.length > 0 && !uid && <p className="rz-si-note">You're not signed in, so your {shots.length > 1 ? "images" : "image"} won't be sent. Edit SmartBoard images to sign in, or send without them.</p>}
          <p className="rz-si-note">Every project is custom-quoted by scope and complexity.</p>
          {failure && <p className="rz-si-err" role="alert">{failure}</p>}
        </>;
      }
    }
  };
  const renderSlide = (index: number, current: boolean) => {
    const key = SLIDES[index].key;
    const mood = SLIDES[index].part === 2;
    return <section key={`${index}-${current ? nav.n : "out"}`} className={`rz-si-slide ${current ? "is-in" : "is-out"} ${nav.dir > 0 ? "is-fwd" : "is-back"}${nav.n ? "" : " is-first"}`} data-current={current ? "" : undefined} data-slide={key}
      aria-hidden={current ? undefined : true} ref={current ? undefined : (el) => el?.setAttribute("inert", "")}
      onAnimationEnd={current ? undefined : (e) => { if (e.target === e.currentTarget) setNav((p) => ({ ...p, prev: -1 })); }}>
      <h1 id={`si-q-${key}`} tabIndex={-1}>{ASK[key][0]}</h1>
      <p className="rz-mono">{ASK[key][1]}</p>
      {started && key === "who" && <p className="rz-si-note">Starting from the {started.title} case study.</p>}
      <div className="rz-si-answer">{answer(key)}{key !== "review" && err(key)}</div>
      {mood && <div className="rz-si-preview"><p className="rz-mono">Live SmartBoard</p>{board}</div>}
    </section>;
  };

  return <Shell className="rz-si-shell"><div className="rz-si rz-spectral" data-palette={d.palette || "bloom"}>
    {sent ? <section className="rz-si-sheet rz-glass rz-si-done" aria-live="polite">
      <span className="rz-si-check" aria-hidden><Check size={22} /></span>
      <h1 ref={done} tabIndex={-1}>Brief received.</h1>
      <p>We'll quote it through Square. Continue in RhozeOS with this project.</p>
      {/* Square: estimates, deposits and invoices are sent by the team from Square. When a real Square estimate or
          invoice URL exists for a request, link it from step 02/03 here. Nothing calls Square from this page today. */}
      <div className="rz-si-next">
        <h2 className="rz-mono">Estimate &amp; lock-in via Square</h2>
        <ol>
          <li><span className="rz-mono">01</span><div><b>We review your brief</b></div></li>
          <li><span className="rz-mono">02</span><div><b>You get a custom estimate</b><small>From Rhozeland through Square, priced to your scope, sent to {d.email || "the email you gave us"}.</small></div></li>
          <li><span className="rz-mono">03</span><div><b>Accept and pay the deposit</b><small>Paid upfront in Square to lock your dates and start work. Then, optionally, take it to RhozeOS.</small></div></li>
        </ol>
        <p className="rz-si-assure">Work begins once the deposit is received.</p>
        <a className="rz-si-ask rz-mono" href="mailto:collab@rhozeland.com">Questions? collab@rhozeland.com</a>
      </div>
      <div className="rz-si-part2 rz-spectral" data-palette="prism">
        <p className="rz-mono">Next</p>
        <h2>Continue in RhozeOS</h2>
        <p>Your brief is on the link: who you are, the idea, the timeline, and the work it should feel like. Open the pitch room and pick it up there.</p>
        <a className="rz-pill" href={briefPitchUrl(RHOZEOS_APP_BASE, d)} target="_blank" rel="noopener noreferrer">Continue in RhozeOS <ArrowUpRight aria-hidden /></a>
      </div>
      <a className="rz-pill rz-pill--glass" href="/discover.html">Back to the work</a>
    </section> : <div className="rz-si-sheet rz-glass" role="group" aria-label="Project brief" onKeyDown={onKey}>
      <div className="rz-si-bar" role="progressbar" aria-label="Brief progress" aria-valuemin={1} aria-valuemax={SLIDES.length} aria-valuenow={step + 1}><i style={{ width: `${((step + 1) / SLIDES.length) * 100}%` }} /></div>
      <p className="rz-mono rz-si-count" aria-live="polite">{pad(slide.part + 1)} / {pad(PARTS.length)} · {PARTS[slide.part]}</p>
      <div className="rz-si-stage" ref={stage}>
        {nav.prev >= 0 && renderSlide(nav.prev, false)}
        {renderSlide(step, true)}
      </div>
      <footer className="rz-si-foot">
        {step > 0 ? <button type="button" className="rz-pill rz-pill--glass" onClick={back}><ArrowLeft aria-hidden />Back</button> : <span />}
        <button type="button" className="rz-pill" disabled={busy} onClick={forward}>{step < REVIEW ? <>{editing ? "Done" : "Continue"} <ArrowRight aria-hidden /></> : busy ? "Sending…" : <>Send brief <ArrowRight aria-hidden /></>}</button>
      </footer>
    </div>}
  </div></Shell>;
}
