import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { Shell } from "@/create/shared";
import SpotMap from "./SpotMap";
import ListSpace from "./ListSpace";
import Lightbox, { type LightboxItem } from "./Lightbox";
import { displayCatalog, loadCatalog } from "./catalog";
import { sessionDb } from "./session-db";
import { SHOWCASE, SPOT_SOCIAL, showcaseFor, type ShowcaseItem } from "./showcase";
import {
  PRICE_NOTE, STARTER_CATALOG, cad, defaultPrep, firstOpenDay, formatDayLabel, formatTime, openSlots, quotePrice, upcomingDays, writeDemoBooking,
  type Catalog, type Creator,
} from "./content-day";
import "./book.css";

const STAGES = ["spot", "time", "creator", "extras", "request"] as const;
type Stage = typeof STAGES[number];
const DRAFT = "rz-content-day-draft";
const spring = { type: "spring" as const, stiffness: 380, damping: 34 };

type Draft = {
  spotId: string; onLocation?: boolean; locationAddress?: string; roomHours?: number; packageId: string; creatorId: string;
  reelQty?: number; audioHours?: number; rush?: boolean;
  day: string; slot: string; name: string; email: string; notes: string; stage?: Stage; picked?: boolean; packageChosen?: boolean;
  awaitingConfirm?: boolean;
};

export default function BookPage() {
  const demo = import.meta.env.DEV && new URLSearchParams(location.search).get("demo") === "1";
  const reduce = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const saved = useMemo(() => readDraft(), []);
  const [catalog, setCatalog] = useState<Catalog>(STARTER_CATALOG);
  const [loading, setLoading] = useState(true);
  const [stage, setStage] = useState<Stage>(saved?.stage || "spot");
  const [picked, setPicked] = useState(Boolean(saved?.picked));
  const [onLocation, setOnLocation] = useState(Boolean(saved?.onLocation));
  const [locationAddress, setLocationAddress] = useState(saved?.locationAddress || "");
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
  const [signUp, setSignUp] = useState(true);
  const [uid, setUid] = useState("");
  const [awaitingConfirm, setAwaitingConfirm] = useState(Boolean(saved?.awaitingConfirm));
  const footRef = useRef<HTMLDivElement>(null);
  const sendingPending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [listSpace, setListSpace] = useState(false);
  const [priceOpen, setPriceOpen] = useState(false);
  const [packageChosen, setPackageChosen] = useState(Boolean(saved?.packageChosen) || Boolean(saved?.slot) || Boolean(saved?.stage && saved.stage !== "spot" && saved.stage !== "time"));
  const [profileOpen, setProfileOpen] = useState(false);
  const [lightbox, setLightbox] = useState<{ items: LightboxItem[]; index: number } | null>(null);
  const panelBody = useRef<HTMLDivElement>(null);
  const chipsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    document.title = "Book a content session: Rhozeland";
    loadCatalog().then((next) => displayCatalog(next)).then((next) => {
      setCatalog(next);
      setSpotId((cur) => next.spots.some((row) => row.id === cur) ? cur : next.spots[0]?.id || "");
      setPackageId((cur) => next.packages.some((row) => row.id === cur) ? cur : next.packages[0]?.id || "");
      setCreatorId((cur) => next.creators.some((row) => row.id === cur) ? cur : next.creators[0]?.id || "");
    }).catch(() => undefined).finally(() => setLoading(false));
    const takeSession = (session: { user: { id: string; email?: string | null; user_metadata?: Record<string, unknown> } } | null) => {
      setUid(session?.user.id || "");
      if (session?.user.email) setEmail((cur) => cur || session.user.email || "");
      const meta = session?.user.user_metadata || {};
      const full = String(meta.full_name || meta.display_name || meta.name || "").trim();
      if (full) setName((cur) => cur || full);
    };
    supabase.auth.getSession().then(({ data }) => takeSession(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => takeSession(session));
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    const draft: Draft = { spotId, onLocation, locationAddress, roomHours, packageId, creatorId, reelQty, audioHours, rush, day, slot, name, email, notes, stage, picked, packageChosen, awaitingConfirm };
    localStorage.setItem(DRAFT, JSON.stringify(draft));
  }, [spotId, onLocation, locationAddress, roomHours, packageId, creatorId, reelQty, audioHours, rush, day, slot, name, email, notes, stage, picked, packageChosen, awaitingConfirm]);

  const spot = onLocation ? null : (catalog.spots.find((row) => row.id === spotId) || catalog.spots[0] || null);
  const pack = catalog.packages.find((row) => row.id === packageId) || catalog.packages[0];
  const creator = catalog.creators.find((row) => row.id === creatorId) || catalog.creators[0];
  const choices = [
    ...(reelQty > 0 ? [{ id: catalog.extras.find((row) => row.pricing === "reel")?.id || "", qty: reelQty }] : []),
    ...(audioHours > 0 ? [{ id: catalog.extras.find((row) => row.pricing === "hourly")?.id || "", qty: Math.max(2, audioHours) }] : []),
    ...(rush ? [{ id: catalog.extras.find((row) => row.pricing === "percent")?.id || "", qty: 1 }] : []),
  ].filter((row) => row.id);
  const quote = pack && creator ? quotePrice(catalog, pack.id, picked && !onLocation ? spot?.id || null : null, creator.id, choices, roomHours) : null;
  const days = useMemo(() => upcomingDays(), []);
  const slots = creator && pack && day ? openSlots({ catalog, spotId: onLocation ? "" : spot?.id || "", creatorId: creator.id, hours: pack.hours, day }) : [];
  useEffect(() => {
    if (!creator || !pack || !day) return;
    if (openSlots({ catalog, spotId: onLocation ? "" : spot?.id || "", creatorId: creator.id, hours: pack.hours, day }).length) return;
    const next = firstOpenDay({ catalog, spotId: onLocation ? "" : spot?.id || "", creatorId: creator.id, hours: pack.hours, days });
    if (next && next !== day) { setDay(next); setSlot(""); }
  }, [catalog, spot?.id, creator, pack, day, days, onLocation]);
  useEffect(() => { panelBody.current?.scrollTo({ top: 0 }); }, [stage, picked]);
  useEffect(() => {
    chipsRef.current?.scrollTo({ left: 0 });
  }, [stage, picked, slot, reelQty, audioHours, rush]);
  const audioDay = audioHours > 0;
  const work = showcaseFor({ event: stage === "spot", audio: audioDay, full: pack?.slug === "full-day" });
  const placeName = !picked ? "Pick a spot" : onLocation ? (locationAddress.trim() || "your space") : spot?.name || "a partner space";
  const social = spot ? SPOT_SOCIAL[spot.slug] : null;
  const motionProps = reduce ? { duration: 0.01 } : spring;

  const pickSpot = (id: string) => {
    setOnLocation(false);
    setSpotId(id);
    setPicked(true);
    setStage("spot");
    setSlot("");
  };
  const pickLocation = () => {
    setOnLocation(true);
    setPicked(true);
    setStage("spot");
    setSlot("");
  };

  const openWork = (item: ShowcaseItem, list: ShowcaseItem[]) => {
    setLightbox({
      index: Math.max(0, list.findIndex((row) => row.slug === item.slug)),
      items: list.map((row) => ({ src: row.cover, alt: row.title, video: row.film || row.preview, caption: `${row.title} · ${row.client}` })),
    });
  };

  const submit = async (userId = uid) => {
    if (!quote || !pack || !creator || !slot) return;
    setError("");
    if (demo) {
      const start = new Date(slot);
      writeDemoBooking({
        id: "demo-booking", release_id: "preview", spot_id: spot?.id || null, creator_id: creator.id, package_id: pack.id,
        extra_ids: choices.map((row) => row.id), slot_start: start.toISOString(), slot_end: new Date(start.getTime() + pack.hours * 3600000).toISOString(),
        hours: pack.hours, price_cents: quote.total_cents, deposit_cents: quote.deposit_cents, breakdown: quote.lines,
        price_note: quote.note, status: "requested", client_name: name || "Demo client", client_email: email || "demo@rhozeland.com",
        notes, decline_note: "", prep: defaultPrep(), reference_links: [], spot_name: onLocation ? (locationAddress.trim() || "Your space") : spot?.name || "Your space",
        creator_name: creator.name, package_name: pack.name,
      });
      localStorage.removeItem(DRAFT);
      location.assign("/workspace/preview?demo=content-day");
      return;
    }
    if (!userId) { setError("Sign in to send the request. Your choices stay on this page."); return; }
    if (catalog.source !== "live") {
      setError("The booking desk is not connected yet. The team still needs to apply the content session migration.");
      return;
    }
    setBusy(true);
    const { data, error: submitError } = await sessionDb.rpc("content_day_submit", {
      p_data: {
        spot_id: onLocation ? "" : spot?.id,
        on_location: onLocation,
        location_address: onLocation ? locationAddress.trim() : "",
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
    const savedRow = data as { release_id?: string } | null;
    if (submitError || !savedRow?.release_id) {
      sendingPending.current = false;
      setError(submitError?.message || "The request did not send. Try another time.");
      return;
    }
    localStorage.removeItem(DRAFT);
    location.assign(`/workspace/${savedRow.release_id}`);
  };

  const holdForConfirm = () => {
    setAwaitingConfirm(true);
    setError("");
    localStorage.setItem(DRAFT, JSON.stringify({
      spotId, onLocation, locationAddress, roomHours, packageId, creatorId, reelQty, audioHours, rush, day, slot, name, email, notes,
      stage: "request", picked: true, packageChosen: true, awaitingConfirm: true,
    }));
  };

  const sendRequest = async () => {
    if (demo || uid) { await submit(uid); return; }
    const em = email.trim().toLowerCase();
    if (!name.trim()) { setError("Add your name."); return; }
    if (!/^\S+@\S+\.\S+$/.test(em)) { setError("Enter a valid email."); return; }
    if (password.length < (signUp ? 8 : 6)) { setError(signUp ? "Use at least 8 characters for your password." : "Enter your password."); return; }
    setError("");
    setBusy(true);
    const signed = signUp
      ? await supabase.auth.signUp({ email: em, password, options: { data: { full_name: name.trim() }, emailRedirectTo: `${location.origin}/session` } })
      : await supabase.auth.signInWithPassword({ email: em, password });
    const alreadyRegistered = Boolean(signed.error && /registered|exists|already/i.test(signed.error.message))
      || (!signed.error && !signed.data.session && (signed.data.user?.identities?.length ?? 0) === 0);
    if (signUp && alreadyRegistered) {
      const existing = await supabase.auth.signInWithPassword({ email: em, password });
      setBusy(false);
      if (existing.error) {
        setSignUp(false);
        setError(/confirm/i.test(existing.error.message) ? "Confirm your email, then come back. Your request is saved." : "That email already has an account. Sign in to send the request.");
        if (/confirm/i.test(existing.error.message)) holdForConfirm();
        return;
      }
      setUid(existing.data.session?.user.id || "");
      await submit(existing.data.session?.user.id || "");
      return;
    }
    setBusy(false);
    if (signed.error) {
      if (/confirm/i.test(signed.error.message)) { holdForConfirm(); return; }
      setError(signed.error.message);
      return;
    }
    if (!signed.data.session) { holdForConfirm(); return; }
    setUid(signed.data.session.user.id);
    await submit(signed.data.session.user.id);
  };

  const google = async () => {
    localStorage.setItem(DRAFT, JSON.stringify({ spotId, onLocation, locationAddress, roomHours, packageId, creatorId, reelQty, audioHours, rush, day, slot, name, email, notes, stage: "request", picked: true, packageChosen: true }));
    const result = await lovable.auth.signInWithOAuth("google", { redirect_uri: location.origin + "/session" });
    if (result.error) setError("Google sign-in didn't work. Try email.");
  };

  useEffect(() => {
    if (!awaitingConfirm || !uid || loading || sendingPending.current || stage !== "request") return;
    sendingPending.current = true;
    setAwaitingConfirm(false);
    void submit(uid);
  }, [awaitingConfirm, uid, stage, loading]);

  useEffect(() => {
    const foot = footRef.current;
    const panel = foot?.parentElement;
    if (!foot || !panel) return;
    const sync = () => panel.style.setProperty("--rz-session-foot", `${Math.ceil(foot.getBoundingClientRect().height)}px`);
    sync();
    const watch = new ResizeObserver(sync);
    watch.observe(foot);
    return () => watch.disconnect();
  }, [stage, picked, uid, signUp, awaitingConfirm, busy, error]);

  const canAdvance = stage === "spot" ? picked && (!onLocation || locationAddress.trim().length >= 4) : stage === "time" ? !!slot && !!pack && packageChosen : true;
  const nextStage = () => {
    if (stage === "time") setPackageChosen(true);
    const index = STAGES.indexOf(stage);
    if (index < STAGES.length - 1) setStage(STAGES[index + 1]);
  };
  const priced = packageChosen && quote;
  const starter = catalog.packages.find((row) => row.slug === "starter") || catalog.packages[0];
  const fromCents = starter?.price_cents ?? 15000;
  const fromHst = Math.round(fromCents * 0.13);

  return (
    <Shell className="rz-session-shell">
      <div className={`rz-session${priceOpen ? " is-price" : ""}`}>
        <SpotMap
          spots={catalog.spots}
          selectedId={picked && !onLocation ? spot?.id || "" : ""}
          onLocation={picked && onLocation}
          reduce={reduce}
          onSelect={pickSpot}
          onPickLocation={pickLocation}
        />

        <div className={`rz-session-intro${picked ? " is-compact" : ""}`}>
          <p className="rz-session-kicker">Toronto content house</p>
          <h1>Book a content session.</h1>
          <p>One sitting. Photos, video and audio, shot by people who know the angles and the trends.</p>
          {demo && <p className="rz-session-demo">Demo · no charge</p>}
          <button type="button" className="rz-session-text" onClick={() => setListSpace(true)}>List your space</button>
        </div>
        {demo && picked && <p className="rz-session-demo is-float">Demo · no charge</p>}

        {loading && <div className="rz-session-skel" role="status" aria-label="Loading partner spaces"><span /><span /><span /></div>}
        {!loading && catalog.spots.length === 0 && (
          <div className="rz-session-empty">No partner spaces are listed yet. Your space is still on the map.</div>
        )}

        <AnimatePresence>
          {picked && (
            <motion.aside
              className="rz-session-panel"
              initial={reduce ? false : { opacity: 0, y: 28 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduce ? undefined : { opacity: 0, y: 18 }}
              transition={motionProps}
              layout={!reduce}
            >
              <div className="rz-session-chips" aria-label="Your choices" ref={chipsRef}>
                <button type="button" onClick={() => setStage("spot")}>{onLocation ? (locationAddress.trim() || "Your space") : spot?.name || "Spot"}</button>
                {slot && <button type="button" onClick={() => setStage("time")}>{formatDayLabel(day)} · {formatTime(new Date(slot))}</button>}
                {STAGES.indexOf(stage) > 1 && creator && <button type="button" onClick={() => setStage("creator")}>{creator.name}</button>}
                {(reelQty > 0 || audioHours > 0 || rush) && <button type="button" onClick={() => setStage("extras")}>Add-ons</button>}
              </div>

              <div className="rz-session-scrollbody" ref={panelBody}>
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={stage}
                  initial={reduce ? false : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduce ? undefined : { opacity: 0, y: -6 }}
                  transition={reduce ? { duration: 0.01 } : { duration: 0.28, ease: [0.2, 0.8, 0.2, 1] }}
                >
                  {stage === "spot" && (
                    <SpotStage
                      onLocation={onLocation}
                      locationAddress={locationAddress}
                      onAddress={setLocationAddress}
                      spot={spot}
                      social={social}
                      onOpen={(index) => spot && setLightbox({
                        index,
                        items: spot.photos.map((src, photoIndex) => ({ src, alt: `${spot.name} photo ${photoIndex + 1}`, caption: spot.name })),
                      })}
                    />
                  )}
                  {stage === "time" && pack && (
                    <div className="rz-session-stack">
                      <p className="rz-session-kicker">Time</p>
                      <h2>When should we shoot?</h2>
                      <div className="rz-session-packs">
                        {catalog.packages.map((row) => (
                          <button key={row.id} type="button" className="rz-session-choice" aria-pressed={packageChosen && row.id === pack.id} onClick={() => { setPackageId(row.id); setPackageChosen(true); setRoomHours(row.hours); setSlot(""); }}>
                            <b>{row.name}</b>
                            <span>{row.slug === "starter" ? "About 2 hours" : `${row.hours} hours`} · {cad(row.price_cents)}</span>
                          </button>
                        ))}
                      </div>
                      {packageChosen && !onLocation && spot && (
                        <div className="rz-session-room">
                          <b>Studio room at {spot.name}</b>
                          <span>{cad(spot.room_rate_cents ?? 4000)}/hr · {roomHours} hrs · {cad(roomHours * (spot.room_rate_cents ?? 4000))}</span>
                          <div className="rz-session-stepper">
                            <button type="button" onClick={() => setRoomHours((n) => Math.max(1, n - 1))}>Fewer hours</button>
                            <button type="button" onClick={() => setRoomHours((n) => n + 1)}>More hours</button>
                          </div>
                        </div>
                      )}
                      {packageChosen && (
                        <>
                          <div className="rz-session-scroll">
                            {days.map((key) => (
                              <button key={key} type="button" aria-pressed={day === key} onClick={() => { setDay(key); setSlot(""); }}>{formatDayLabel(key)}</button>
                            ))}
                          </div>
                          <div className="rz-session-slots">
                            {slots.map((item) => (
                              <button key={item.toISOString()} type="button" aria-pressed={slot === item.toISOString()} onClick={() => setSlot(item.toISOString())}>{formatTime(item)}</button>
                            ))}
                          </div>
                          {slots.length === 0 && <p className="rz-session-quiet">No open times this day. Pick another date.</p>}
                        </>
                      )}
                      {!packageChosen && <p className="rz-session-quiet">Pick a package to see open times.</p>}
                    </div>
                  )}
                  {stage === "creator" && creator && (
                    <CreatorStage
                      creator={creator}
                      work={work}
                      reduce={reduce}
                      onOpen={(item) => openWork(item, work)}
                      onProfile={() => setProfileOpen(true)}
                    />
                  )}
                  {stage === "extras" && (
                    <div className="rz-session-stack">
                      <p className="rz-session-kicker">Add-ons</p>
                      <h2>Add what the session needs</h2>
                      <p className="rz-session-quiet">Raw footage is included. Prices are CAD before HST.</p>
                      <div className="rz-session-toggle" data-on={reelQty > 0}>
                        <div><b>Edited reel</b><span>$75 each. From the 4th, $60.</span></div>
                        <div className="rz-session-stepper">
                          <button type="button" aria-label="Fewer reels" onClick={() => setReelQty((n) => Math.max(0, n - 1))}>−</button>
                          <b>{reelQty}</b>
                          <button type="button" aria-label="More reels" onClick={() => setReelQty((n) => n + 1)}>+</button>
                        </div>
                      </div>
                      <div className="rz-session-toggle" data-on={audioHours > 0}>
                        <div><b>Audio specialist</b><span>$75/hr, 2-hour minimum.</span></div>
                        <div className="rz-session-stepper">
                          <button type="button" aria-label="Less audio" onClick={() => setAudioHours((n) => n <= 2 ? 0 : n - 1)}>−</button>
                          <b>{audioHours ? `${audioHours}h` : "Off"}</b>
                          <button type="button" aria-label="More audio" onClick={() => setAudioHours((n) => n < 2 ? 2 : n + 1)}>+</button>
                        </div>
                      </div>
                      <button type="button" className="rz-session-toggle" data-on={rush} aria-pressed={rush} onClick={() => setRush((v) => !v)}>
                        <div><b>Rush delivery within 48h</b><span>+25% of the subtotal</span></div>
                        <i>{rush ? "On" : "Off"}</i>
                      </button>
                    </div>
                  )}
                  {stage === "request" && quote && pack && creator && (
                    <div className="rz-session-stack">
                      <p className="rz-session-kicker">Request</p>
                      <h2>Send the request</h2>
                      <p className="rz-session-quiet">{placeName} · {formatDayLabel(day)} · {slot ? formatTime(new Date(slot)) : ""} · {creator.name}</p>
                      {awaitingConfirm ? (
                        <p className="rz-session-quiet" role="status">Check your email to confirm the account. Your request is saved and will send after you confirm. You can leave this page.</p>
                      ) : (
                        <>
                          <label>Your name<input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" /></label>
                          <label>Email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></label>
                          {!uid && !demo && (
                            <label>Password<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={signUp ? "new-password" : "current-password"} /></label>
                          )}
                          <label>Notes for the session <span className="rz-session-quiet">Optional</span><textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} /></label>
                          {!uid && !demo && (
                            <>
                              <button type="button" className="rz-session-text" onClick={() => { setSignUp((v) => !v); setError(""); }}>{signUp ? "Already have an account? Sign in" : "New here? Create an account"}</button>
                              <button type="button" className="rz-session-text" onClick={() => void google()}>Continue with Google</button>
                            </>
                          )}
                          {error && <p className="rz-session-error" role="alert">{error}</p>}
                          <p className="rz-session-quiet">Rhozeland reviews the request. After approval you pay the deposit in the project workspace.</p>
                        </>
                      )}
                    </div>
                  )}
                </motion.div>
              </AnimatePresence>
              </div>

              <div className="rz-session-foot" ref={footRef}>
                {stage !== "request" ? (
                  <button type="button" className="rz-session-go" disabled={!canAdvance} onClick={nextStage}>
                    {stage === "spot" ? "Choose a time" : stage === "time" ? "Meet the creator" : stage === "creator" ? "Add-ons" : "Review request"}
                  </button>
                ) : awaitingConfirm ? (
                  <p className="rz-session-quiet">Waiting for email confirmation.</p>
                ) : (
                  <button type="button" className="rz-session-go" disabled={busy || !slot} onClick={() => void sendRequest()}>
                    {busy ? "Sending" : uid || demo ? "Send request" : signUp ? "Create account & send request" : "Sign in & send request"}
                  </button>
                )}
              </div>
            </motion.aside>
          )}
        </AnimatePresence>

        <motion.div className={`rz-price-pill${priceOpen ? " is-open" : ""}`} layout={!reduce}>
          <button type="button" className="rz-price-pill-main" aria-expanded={priceOpen} onClick={() => setPriceOpen((v) => !v)}>
            <span>{priced ? "Live price" : "Sessions"}</span>
            <motion.b key={priced ? quote.total_cents : "from"} initial={reduce ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reduce ? 0 : 0.22 }}>
              {priced ? cad(quote.total_cents) : `From ${cad(fromCents)}`}
            </motion.b>
            <small>{priced ? placeName : "CAD before HST. Pick a package to see the total."}</small>
          </button>
          <AnimatePresence>
            {priceOpen && (
              <motion.div className="rz-price-break" initial={reduce ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={reduce ? undefined : { opacity: 0, y: 6 }}>
                {priced ? (
                  <ul>
                    {quote.lines.map((line) => <li key={line.label}><span>{line.label}</span><span>{line.included || line.cents === 0 ? "Included" : cad(line.cents)}</span></li>)}
                    <li><span>Subtotal</span><span>{cad(quote.subtotal_cents)}</span></li>
                    <li><span>HST {quote.hst_percent}%</span><span>{cad(quote.hst_cents)}</span></li>
                    <li><b>Total</b><b>{cad(quote.total_cents)}</b></li>
                    <li><span>Deposit to hold the date (50%)</span><span>{cad(quote.deposit_cents)}</span></li>
                  </ul>
                ) : (
                  <ul>
                    <li><span>{starter?.name || "Entry"} · about 2 hours</span><span>{cad(fromCents)}</span></li>
                    <li><span>HST 13%</span><span>{cad(fromHst)}</span></li>
                    <li><b>From</b><b>{cad(fromCents + fromHst)}</b></li>
                    <li><span>Studio room and add-ons</span><span>After you pick a package</span></li>
                  </ul>
                )}
                <p>{PRICE_NOTE}</p>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>

      </div>

      {profileOpen && creator && (
        <div className="rz-profile-drawer" role="dialog" aria-modal="true" aria-label={`${creator.name} profile`}>
          <button type="button" className="rz-profile-scrim" aria-label="Close profile" onClick={() => setProfileOpen(false)} />
          <motion.div className="rz-profile-sheet" initial={reduce ? false : { y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={motionProps}>
            <button type="button" className="rz-session-text rz-profile-close" onClick={() => setProfileOpen(false)}>Close profile</button>
            <CreatorStage creator={creator} work={SHOWCASE} reduce={reduce} expanded onOpen={(item) => openWork(item, SHOWCASE)} onProfile={() => setProfileOpen(false)} />
          </motion.div>
        </div>
      )}
      {lightbox && <Lightbox items={lightbox.items} index={lightbox.index} onClose={() => setLightbox(null)} onIndex={(index) => setLightbox((cur) => cur ? { ...cur, index } : cur)} />}
      {listSpace && <ListSpace demo={demo} onClose={() => setListSpace(false)} />}
    </Shell>
  );
}

function SpotStage({
  onLocation, locationAddress, onAddress, spot, social, onOpen,
}: {
  onLocation: boolean;
  locationAddress: string;
  onAddress: (value: string) => void;
  spot: Catalog["spots"][number] | null;
  social: { instagram: string; site: string } | null;
  onOpen: (index: number) => void;
}) {
  if (onLocation || !spot) {
    return (
      <div className="rz-session-stack">
        <p className="rz-session-kicker">On location</p>
        <h2>Your space</h2>
        <p>Shoot at your own address. No studio room, and no room charge.</p>
        <label>Shoot address<input value={locationAddress} onChange={(e) => onAddress(e.target.value)} autoComplete="street-address" placeholder="Street, city" /></label>
      </div>
    );
  }
  return (
    <div className="rz-session-stack">
      <div className="rz-spot-gallery">
        {spot.photos.length === 0 && <div className="rz-spot-empty">Photos to confirm</div>}
        {spot.photos.map((src, index) => (
          <button key={src} type="button" onClick={() => onOpen(index)}>
            <img src={src} alt="" />
          </button>
        ))}
      </div>
      <p className="rz-session-kicker">Partner space</p>
      <h2>{spot.name}</h2>
      <p className="rz-session-quiet">{spot.neighbourhood} · {spot.address}</p>
      <p>{spot.vibe}</p>
      {spot.hours_note && <p className="rz-session-quiet">{publicHours(spot.hours_note)}</p>}
      <p className="rz-session-rate">Studio room {cad(spot.room_rate_cents ?? 4000)}/hr, matched to the session</p>
      {social && (
        <p className="rz-session-quiet">
          <a href={social.site} target="_blank" rel="noreferrer">Website</a>
          {" · "}
          <a href={`https://www.instagram.com/${social.instagram}/`} target="_blank" rel="noreferrer">@{social.instagram}</a>
        </p>
      )}
    </div>
  );
}

function CreatorStage({
  creator, work, reduce, expanded, onOpen, onProfile,
}: {
  creator: Creator;
  work: ShowcaseItem[];
  reduce: boolean;
  expanded?: boolean;
  onOpen: (item: ShowcaseItem) => void;
  onProfile: () => void;
}) {
  const handle = (creator.instagram || "@indolestic").replace("@", "");
  const bio = publicBio(creator.bio);
  return (
    <div className="rz-creator">
      <p className="rz-session-kicker">Creator</p>
      <div className="rz-creator-id">
        {creator.photo_url ? <img src={creator.photo_url} alt="" /> : <span>{creator.name.slice(0, 1)}</span>}
        <div>
          <b>{creator.name}</b>
          <a href={`https://www.instagram.com/${handle}/`} target="_blank" rel="noreferrer">@{handle}</a>
          <small>Founder · Director & content shooter</small>
        </div>
      </div>
      <div className="rz-creator-tags">
        <span>Included</span>
        <span>Photos, video, audio</span>
        <span>Toronto</span>
      </div>
      <div className="rz-work-strip" aria-label="Recent work">
        {work.map((item) => (
          <WorkCard key={item.slug} item={item} reduce={reduce} onOpen={() => onOpen(item)} />
        ))}
      </div>
      <p className="rz-creator-bio">{bio}</p>
      <InstagramPreview handle={handle} covers={SHOWCASE.slice(0, 6)} />
      <button type="button" className="rz-session-text" onClick={onProfile}>{expanded ? "Hide full profile" : "See full profile"}</button>
    </div>
  );
}

function publicBio(bio: string) {
  if (!bio || /more creators can be added/i.test(bio) || /shoots the content session/i.test(bio)) {
    return "Shoots content for brands like Vibrant, EB Games and Drambuie.";
  }
  return bio;
}

function publicHours(note: string) {
  if (/hours are not posted/i.test(note) || /example weekday hours/i.test(note)) {
    return "Sessions by appointment. Times are confirmed when you book.";
  }
  return note.replace(/\s*Source:\s*\S+\.?$/i, "").trim();
}

function InstagramPreview({ handle, covers }: { handle: string; covers: ShowcaseItem[] }) {
  // The public embed often paints as an empty frame, so the panel keeps a local grid that always renders.
  return (
    <div className="rz-ig">
      <div className="rz-ig-head">
        <span>
          <b>@{handle}</b>
          <small>Recent frames. Opens Instagram.</small>
        </span>
        <a href={`https://www.instagram.com/${handle}/`} target="_blank" rel="noreferrer">Instagram</a>
      </div>
      <div className="rz-ig-grid">
        {covers.map((item) => (
          <a key={item.slug} href={`https://www.instagram.com/${handle}/`} target="_blank" rel="noreferrer" aria-label={`${item.title} on Instagram`}>
            <img src={item.cover} alt="" />
          </a>
        ))}
      </div>
    </div>
  );
}

function WorkCard({ item, reduce, onOpen }: { item: ShowcaseItem; reduce: boolean; onOpen: () => void }) {
  const [play, setPlay] = useState(false);
  return (
    <button
      type="button"
      className="rz-work-card"
      onClick={() => {
        if (item.preview && !play && window.matchMedia("(hover: none)").matches) { setPlay(true); return; }
        onOpen();
      }}
      onMouseEnter={() => { if (!reduce) setPlay(true); }}
      onMouseLeave={() => setPlay(false)}
      onFocus={() => { if (!reduce) setPlay(true); }}
      onBlur={() => setPlay(false)}
    >
      <span className="rz-work-media">
        <img src={item.cover} alt="" />
        {play && item.preview && <video src={item.preview} muted loop playsInline autoPlay />}
      </span>
      <b>{item.title}</b>
      <small>{item.client}</small>
    </button>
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
