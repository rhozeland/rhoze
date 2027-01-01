import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { Shell } from "@/create/shared";
import SpotMap from "./SpotMap";
import ListSpace from "./ListSpace";
import { loadCatalog } from "./catalog";
import { sessionDb } from "./session-db";
import { showcaseFor } from "./showcase";
import {
  PRICE_NOTE, STARTER_CATALOG, cad, defaultPrep, firstOpenDay, formatDayLabel, formatTime, openSlots, quotePrice, upcomingDays, writeDemoBooking,
  type Catalog,
} from "./content-day";
import "./book.css";

const STEPS = ["Spot", "Time", "Creator", "Extras", "Request"] as const;
const DRAFT = "rz-content-day-draft";
const ease = [0.2, 0.8, 0.2, 1] as const;

type Draft = {
  spotId: string; onLocation?: boolean; roomHours?: number; packageId: string; creatorId: string;
  reelQty?: number; audioHours?: number; rush?: boolean;
  day: string; slot: string; name: string; email: string; notes: string; step: number;
};

export default function BookPage() {
  const demo = import.meta.env.DEV && new URLSearchParams(location.search).get("demo") === "1";
  const reduce = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const saved = useMemo(() => readDraft(), []);
  const [catalog, setCatalog] = useState<Catalog>(STARTER_CATALOG);
  const [loading, setLoading] = useState(true);
  const [step, setStep] = useState(saved?.step || 0);
  const [onLocation, setOnLocation] = useState(Boolean(saved?.onLocation));
  const [spotId, setSpotId] = useState(saved?.spotId || STARTER_CATALOG.spots[0].id);
  const [packageId, setPackageId] = useState(saved?.packageId || STARTER_CATALOG.packages[0].id);
  const [creatorId, setCreatorId] = useState(saved?.creatorId || STARTER_CATALOG.creators[0].id);
  const [roomHours, setRoomHours] = useState(saved?.roomHours || STARTER_CATALOG.packages[0].hours);
  const [reelQty, setReelQty] = useState(saved?.reelQty || 0);
  const [audioHours, setAudioHours] = useState(saved?.audioHours || 0);
  const [rush, setRush] = useState(Boolean(saved?.rush));
  const [day, setDay] = useState(saved?.day || firstOpenDay({
    catalog: STARTER_CATALOG,
    spotId: saved?.onLocation ? "" : (saved?.spotId || STARTER_CATALOG.spots[0].id),
    creatorId: saved?.creatorId || STARTER_CATALOG.creators[0].id,
    hours: STARTER_CATALOG.packages.find((row) => row.id === saved?.packageId)?.hours || STARTER_CATALOG.packages[0].hours,
  }));
  const [slot, setSlot] = useState(saved?.slot || "");
  const [name, setName] = useState(saved?.name || "");
  const [email, setEmail] = useState(saved?.email || "");
  const [notes, setNotes] = useState(saved?.notes || "");
  const [password, setPassword] = useState("");
  const [signUp, setSignUp] = useState(false);
  const [uid, setUid] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [photo, setPhoto] = useState(0);
  const [listSpace, setListSpace] = useState(false);
  const stepsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    document.title = "Book a content session: Rhozeland";
    loadCatalog().then((next) => {
      setCatalog(next);
      setSpotId((cur) => next.spots.some((row) => row.id === cur) ? cur : next.spots[0]?.id || "");
      setPackageId((cur) => next.packages.some((row) => row.id === cur) ? cur : next.packages[0]?.id || "");
      setCreatorId((cur) => next.creators.some((row) => row.id === cur) ? cur : next.creators[0]?.id || "");
    }).catch(() => undefined).finally(() => setLoading(false));
    supabase.auth.getSession().then(({ data }) => {
      setUid(data.session?.user.id || "");
      if (data.session?.user.email) setEmail((cur) => cur || data.session?.user.email || "");
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
      setUid(session?.user.id || "");
      if (session?.user.email) setEmail((cur) => cur || session.user.email || "");
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
    const active = stepsRef.current?.querySelector<HTMLElement>("[aria-current='step']");
    active?.scrollIntoView({ inline: "center", block: "nearest", behavior: reduce ? "auto" : "smooth" });
  }, [step, reduce]);

  useEffect(() => {
    const draft: Draft = { spotId, onLocation, roomHours, packageId, creatorId, reelQty, audioHours, rush, day, slot, name, email, notes, step };
    localStorage.setItem(DRAFT, JSON.stringify(draft));
  }, [spotId, onLocation, roomHours, packageId, creatorId, reelQty, audioHours, rush, day, slot, name, email, notes, step]);

  const spot = onLocation ? null : (catalog.spots.find((row) => row.id === spotId) || catalog.spots[0] || null);
  const pack = catalog.packages.find((row) => row.id === packageId) || catalog.packages[0];
  const creator = catalog.creators.find((row) => row.id === creatorId) || catalog.creators[0];
  const choices = [
    ...(reelQty > 0 ? [{ id: catalog.extras.find((row) => row.pricing === "reel")?.id || "", qty: reelQty }] : []),
    ...(audioHours > 0 ? [{ id: catalog.extras.find((row) => row.pricing === "hourly")?.id || "", qty: Math.max(2, audioHours) }] : []),
    ...(rush ? [{ id: catalog.extras.find((row) => row.pricing === "percent")?.id || "", qty: 1 }] : []),
  ].filter((row) => row.id);
  const quote = pack && creator ? quotePrice(catalog, pack.id, spot?.id || null, creator.id, choices, roomHours) : null;
  const days = useMemo(() => upcomingDays(), []);
  const slots = creator && pack && day ? openSlots({ catalog, spotId: spot?.id || "", creatorId: creator.id, hours: pack.hours, day }) : [];
  useEffect(() => {
    if (!creator || !pack || !day) return;
    if (openSlots({ catalog, spotId: spot?.id || "", creatorId: creator.id, hours: pack.hours, day }).length) return;
    const next = firstOpenDay({ catalog, spotId: spot?.id || "", creatorId: creator.id, hours: pack.hours, days });
    if (next && next !== day) { setDay(next); setSlot(""); }
  }, [catalog, spot?.id, creator, pack, day, days]);
  const audioDay = audioHours > 0;
  const work = showcaseFor({ event: step === 0, audio: audioDay, full: pack?.slug === "full-day" });
  const canNext = step === 0 ? onLocation || !!spot : step === 1 ? !!slot && !!pack : step === 2 ? !!creator : true;
  const placeName = onLocation ? "your space" : spot?.name || "a partner space";

  const pickSpot = (id: string) => {
    setOnLocation(false);
    setSpotId(id);
    setPhoto(0);
  };

  const submit = async () => {
    if (!quote || !pack || !creator || !slot) return;
    setError("");
    if (demo) {
      const start = new Date(slot);
      writeDemoBooking({
        id: "demo-booking", release_id: "preview", spot_id: spot?.id || null, creator_id: creator.id, package_id: pack.id,
        extra_ids: choices.map((row) => row.id), slot_start: start.toISOString(), slot_end: new Date(start.getTime() + pack.hours * 3600000).toISOString(),
        hours: pack.hours, price_cents: quote.total_cents, deposit_cents: quote.deposit_cents, breakdown: quote.lines,
        price_note: quote.note, status: "requested", client_name: name || "Demo client", client_email: email || "demo@rhozeland.com",
        notes, decline_note: "", prep: defaultPrep(), reference_links: [], spot_name: onLocation ? "On location" : spot?.name || "On location",
        creator_name: creator.name, package_name: pack.name,
      });
      localStorage.removeItem(DRAFT);
      location.assign("/workspace/preview?demo=content-day");
      return;
    }
    if (!uid) { setError("Sign in to send the request. Your choices stay on this page."); return; }
    if (catalog.source !== "live") {
      setError("The booking desk is not connected yet. The team still needs to apply the content session migration.");
      return;
    }
    setBusy(true);
    const { data, error: submitError } = await sessionDb.rpc("content_day_submit", {
      p_data: {
        spot_id: onLocation ? "" : spot?.id,
        on_location: onLocation,
        room_hours: onLocation ? 0 : roomHours,
        creator_id: creator.id,
        package_id: pack.id,
        extras: choices,
        slot_start: slot,
        client_name: name,
        client_email: email,
        notes,
      },
    });
    setBusy(false);
    const saved = data as { release_id?: string } | null;
    if (submitError || !saved?.release_id) {
      setError(submitError?.message || "The request did not send. Try another time.");
      return;
    }
    localStorage.removeItem(DRAFT);
    location.assign(`/workspace/${saved.release_id}`);
  };

  const signIn = async () => {
    setError("");
    setBusy(true);
    const em = email.trim().toLowerCase();
    const result = signUp
      ? await supabase.auth.signUp({ email: em, password, options: { data: { full_name: name.trim() } } })
      : await supabase.auth.signInWithPassword({ email: em, password });
    setBusy(false);
    if (result.error) { setError(result.error.message); return; }
    if (signUp && !result.data.session) { setError("Check your email to finish signing up. Your choices are saved."); return; }
    setUid(result.data.session?.user.id || result.data.user?.id || "");
  };

  const google = async () => {
    localStorage.setItem(DRAFT, JSON.stringify({ spotId, onLocation, roomHours, packageId, creatorId, reelQty, audioHours, rush, day, slot, name, email, notes, step: 4 }));
    const result = await lovable.auth.signInWithOAuth("google", { redirect_uri: location.origin + "/session" });
    if (result.error) setError("Google sign-in didn't work. Try email.");
  };

  return (
    <Shell>
      <div className="rz-book">
        <div className={`rz-book-wrap${step > 0 ? " is-later" : ""}`}>
          <p className="rz-book-kicker">Toronto content house</p>
          <h1>Book a content session.<em>One sitting. Photos, video and audio, shot by people who know the angles and the trends.</em></h1>
          <p className="rz-book-lead">One session gives you several pieces: photos plus short-form video, and audio if you add it. Sessions start at $150 CAD for about 2 hours. Half day is $350 and Full day is $650, before HST. A partner room is optional, at that partner’s hourly rate. {PRICE_NOTE}</p>
          {demo && <p className="rz-book-note">Local demo. No real booking or charge is made.</p>}
          {loading && <p className="rz-book-meta" role="status">Loading partner spaces…</p>}
          <p className="rz-book-step-now">Step {step + 1} of {STEPS.length} · {STEPS[step]}</p>
          <div className="rz-book-progress" aria-hidden="true"><span style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} /></div>
          <div className="rz-book-steps" role="tablist" aria-label="Booking steps" ref={stepsRef}>
            {STEPS.map((label, index) => (
              <button key={label} type="button" aria-current={step === index ? "step" : undefined} onClick={() => setStep(index)}>{index + 1}. {label}</button>
            ))}
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={step}
              initial={reduce ? { opacity: 0 } : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, y: -10 }}
              transition={{ duration: reduce ? 0.01 : 0.35, ease }}
            >
              {step === 0 && (
                <div className="rz-book-grid">
                  <SpotMap spots={catalog.spots} selectedId={onLocation ? "" : spot?.id || ""} onSelect={pickSpot} />
                  <div className="rz-book-list">
                    {catalog.spots.length === 0 && <p>No partner spaces are listed yet. You can still shoot on location.</p>}
                    {catalog.spots.map((row) => (
                      <button key={row.id} type="button" className={`rz-book-spot${!onLocation && row.id === spot?.id ? " is-on" : ""}`} aria-pressed={!onLocation && row.id === spot?.id} onClick={() => pickSpot(row.id)}>
                        <div className="rz-book-photo">
                          {row.photos[row.id === spot?.id ? photo % Math.max(row.photos.length, 1) : 0]
                            ? <img src={row.photos[row.id === spot?.id ? photo % row.photos.length : 0]} alt="" />
                            : <span>Photos to confirm</span>}
                        </div>
                        <b>{row.name}</b>
                        <div className="rz-book-meta">{row.neighbourhood}</div>
                        <p>{row.vibe}</p>
                        <div className="rz-book-meta">{row.address || "Address to confirm"}</div>
                        <div className="rz-book-meta">Studio room {cad(row.room_rate_cents ?? 4000)}/hr, matched to the session length</div>
                        {row.hours_note && <div className="rz-book-meta">{row.hours_note}</div>}
                      </button>
                    ))}
                    <button type="button" className={`rz-book-spot${onLocation ? " is-on" : ""}`} aria-pressed={onLocation} onClick={() => { setOnLocation(true); setPhoto(0); }}>
                      <b>No studio — on location / your space</b>
                      <p>Shoot where you already are. No room fee.</p>
                    </button>
                    {spot && !onLocation && spot.photos.length > 1 && (
                      <div className="rz-book-chips">
                        {spot.photos.map((src, index) => (
                          <button key={src} type="button" aria-pressed={photo === index} onClick={() => setPhoto(index)}>Photo {index + 1}</button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {step === 1 && (
                <div className="rz-book-card">
                  <h2>How long is the session?</h2>
                  <div className="rz-book-packs">
                    {catalog.packages.map((row) => (
                      <button key={row.id} type="button" className="rz-book-choice" aria-pressed={row.id === pack?.id} onClick={() => { setPackageId(row.id); setRoomHours(row.hours); setSlot(""); }}>
                        <b>{row.name}</b>
                        <div className="rz-book-meta">{row.slug === "starter" ? "About 2 hours" : `${row.hours} hours`} · {cad(row.price_cents)}{row.price_placeholder ? " · placeholder" : ""}</div>
                        <p>{row.blurb}</p>
                        <ul>{(row.deliverables || []).map((item) => <li key={item}>{item}</li>)}</ul>
                      </button>
                    ))}
                  </div>
                  {!onLocation && spot && pack && (
                    <div className="rz-book-choice" aria-pressed="true">
                      <b>Studio room at {spot.name}</b>
                      <div className="rz-book-meta">{cad(spot.room_rate_cents ?? 4000)}/hr · matches the session by default</div>
                      <div className="rz-book-chips">
                        <button type="button" onClick={() => setRoomHours((n) => Math.max(1, n - 1))}>Fewer hours</button>
                        <span>{roomHours} hrs · {cad(roomHours * (spot.room_rate_cents ?? 4000))}</span>
                        <button type="button" onClick={() => setRoomHours((n) => n + 1)}>More hours</button>
                      </div>
                    </div>
                  )}
                  <h2>Date, Toronto</h2>
                  <div className="rz-book-chips">
                    {days.map((key) => (
                      <button key={key} type="button" aria-pressed={day === key} onClick={() => { setDay(key); setSlot(""); }}>{formatDayLabel(key)}</button>
                    ))}
                  </div>
                  <h2>Open times</h2>
                  <div className="rz-book-chips">
                    {slots.map((item) => (
                      <button key={item.toISOString()} type="button" aria-pressed={slot === item.toISOString()} onClick={() => setSlot(item.toISOString())}>{formatTime(item)}</button>
                    ))}
                  </div>
                  {slots.length === 0 && <p>No open times this day. Pick another date.</p>}
                </div>
              )}

              {step === 2 && creator && (
                <div className="rz-book-card rz-book-creator">
                  <div className="rz-book-face">
                    {creator.photo_url ? <img src={creator.photo_url} alt={creator.name} /> : <span>{creator.name.slice(0, 1)}</span>}
                  </div>
                  <div>
                    <h2>{creator.name}</h2>
                    {creator.instagram && <a href={`https://www.instagram.com/${creator.instagram.replace("@", "")}/`}>{creator.instagram}</a>}
                    <p>{creator.bio}</p>
                    <p className="rz-book-meta">{creator.rate_cents ? cad(creator.rate_cents) : "Included in the session"}</p>
                  </div>
                  <div className="rz-book-work">
                    <h3>{audioDay ? "Work with sound" : "Recent content"}</h3>
                    <div className="rz-book-reel">
                      {work.map((item) => (
                        <a key={item.slug} href={item.href}>
                          <img src={item.cover} alt="" />
                          <b>{item.title}</b>
                          <span>{item.client}</span>
                        </a>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {step === 3 && (
                <div className="rz-book-card">
                  <h2>Add-ons</h2>
                  <p className="rz-book-meta">Raw footage is included. Prices are CAD before HST.</p>
                  <div className="rz-book-choice" aria-pressed={reelQty > 0}>
                    <b>Edited reel</b>
                    <div className="rz-book-meta">$75 each. From the 4th reel onward, $60 each.</div>
                    <div className="rz-book-chips">
                      <button type="button" onClick={() => setReelQty((n) => Math.max(0, n - 1))}>Fewer</button>
                      <span>{reelQty}</span>
                      <button type="button" onClick={() => setReelQty((n) => n + 1)}>More</button>
                    </div>
                  </div>
                  <div className="rz-book-choice" aria-pressed={audioHours > 0}>
                    <b>Audio specialist or recording</b>
                    <div className="rz-book-meta">$75 per hour, 2-hour minimum.</div>
                    <div className="rz-book-chips">
                      <button type="button" onClick={() => setAudioHours((n) => n <= 2 ? 0 : n - 1)}>Fewer</button>
                      <span>{audioHours ? `${audioHours}h` : "Off"}</span>
                      <button type="button" onClick={() => setAudioHours((n) => n < 2 ? 2 : n + 1)}>More</button>
                    </div>
                  </div>
                  <button type="button" className="rz-book-choice" aria-pressed={rush} onClick={() => setRush((v) => !v)}>
                    <b>Rush delivery within 48h</b>
                    <div className="rz-book-meta">+25% of the subtotal</div>
                  </button>
                  <p className="rz-book-meta">Raw footage is included.</p>
                  {audioDay && <p className="rz-book-note">This session covers audio and video.</p>}
                </div>
              )}

              {step === 4 && quote && pack && creator && (
                <div className="rz-book-card">
                  <h2>Send the request</h2>
                  <p>{placeName} · {formatDayLabel(day)} · {slot ? formatTime(new Date(slot)) : ""} · {creator.name}{audioDay ? " · audio and video" : ""}</p>
                  <ul className="rz-book-lines">
                    {quote.lines.map((line) => (
                      <li key={line.label}><span>{line.label}{line.placeholder ? " · to confirm" : ""}{line.included ? " · included" : ""}</span><span>{cad(line.cents)}</span></li>
                    ))}
                    <li><span>Subtotal</span><span>{cad(quote.subtotal_cents)}</span></li>
                    <li><span>HST {quote.hst_percent}%</span><span>{cad(quote.hst_cents)}</span></li>
                    <li><b>Total</b><b>{cad(quote.total_cents)}</b></li>
                    <li><span>Deposit to hold the date ({catalog.deposit_percent}%)</span><span>{cad(quote.deposit_cents)}</span></li>
                    <li><span>Balance before edited files</span><span>{cad(quote.total_cents - quote.deposit_cents)}</span></li>
                  </ul>
                  <p className="rz-book-note">{PRICE_NOTE}</p>
                  <p className="rz-book-meta">{catalog.deposit_note}</p>
                  {quote.note && quote.note !== PRICE_NOTE && <p className="rz-book-meta">{quote.note}</p>}
                  <label>Your name<input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" /></label>
                  <label>Email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></label>
                  <label>Notes for the session<textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} /></label>
                  {!uid && !demo && (
                    <div className="rz-book-auth">
                      <p>Sign in to send this. Your spot, time, and extras stay here.</p>
                      <label>Password<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={signUp ? "new-password" : "current-password"} /></label>
                      <button type="button" className="rz-book-next" disabled={busy} onClick={() => void signIn()}>{signUp ? "Create account" : "Sign in"}</button>
                      <button type="button" className="rz-book-quiet" onClick={() => setSignUp((v) => !v)}>{signUp ? "Already have an account? Sign in" : "New here? Create an account"}</button>
                      <button type="button" className="rz-book-quiet" onClick={() => void google()}>Continue with Google</button>
                    </div>
                  )}
                  {error && <p className="rz-book-error" role="alert">{error}</p>}
                  <button type="button" className="rz-book-next" disabled={busy || !slot || (!demo && !uid)} onClick={() => void submit()}>{busy ? "Sending" : "Send request"}</button>
                  <p className="rz-book-meta">Rhozeland reviews the request. After approval you pay the deposit in the project workspace.</p>
                </div>
              )}
            </motion.div>
          </AnimatePresence>

          <div className="rz-book-price">
            <div>
              <div className="rz-book-meta">Live price</div>
              <b>{quote ? cad(quote.total_cents) : cad(16950)}</b>
              <div className="rz-book-meta">{quote ? `${cad(quote.subtotal_cents)} + HST ${cad(quote.hst_cents)}` : "Before HST"} · {placeName}</div>
            </div>
            {step < 4 ? (
              <button type="button" className="rz-book-next" disabled={!canNext} onClick={() => setStep((n) => Math.min(4, n + 1))}>Continue</button>
            ) : (
              <a className="rz-book-meta" href="/start">Need a custom project?</a>
            )}
          </div>
          <p className="rz-book-partner">Have a space for sessions? <button type="button" className="rz-book-quiet" onClick={() => setListSpace(true)}>List your space</button></p>
        </div>
      </div>
      {listSpace && <ListSpace demo={demo} onClose={() => setListSpace(false)} />}
    </Shell>
  );
}

function readDraft(): Draft | null {
  try {
    const raw = localStorage.getItem(DRAFT);
    return raw ? JSON.parse(raw) as Draft : null;
  } catch {
    return null;
  }
}
