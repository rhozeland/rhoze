// Creator Board. A rounded artboard on the shared mesh. Notes and labels are liquid glass.
// Photos and video stay crisp. The black pill and the dial rail follow the reference tool.
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import GlassStage, { type StageMode } from "./glass-stage";
import { boardHtml, clamp, shapeRadius, sizeReadout, springStep, GLASS_DEFAULTS, type GlassCard, type GlassShape } from "./glass-math";
import { boardItemType, isStoredMedia, removedBoardIds } from "./board-store";
import "./liquid-board.css";

const FILM = "/media/rz-vocal-session.mp4";
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2));

const blank = (over: Partial<GlassCard>): GlassCard => ({
  id: uid(), kind: "shape", x: 220, y: 120, w: 420, h: 480, radius: 36, shape: "card",
  title: "", caption: "", direction: "vertical", color: "#ffffff", showText: false, url: "", ...over,
});

type Drag =
  | { kind: "move"; id: string; dx: number; dy: number; ids: string[] }
  | { kind: "resize"; id: string; handle: string; ox: number; oy: number; ow: number; oh: number }
  | { kind: "radius"; id: string; start: number; y: number }
  | { kind: "marquee"; x: number; y: number; cx: number; cy: number }
  | { kind: "dial"; key: "refraction" | "dispersion" | "blur"; y: number; start: number };

const HANDLES = ["nw", "n", "ne", "e", "se", "s", "sw", "w"] as const;

function Dial({ label, value, display, color, onPointerDown }: { label: string; value: number; display: string; color: string; onPointerDown: (e: React.PointerEvent) => void }) {
  const r = 18;
  const c = 2 * Math.PI * r;
  const pct = clamp(value, 0, 1);
  return (
    <button type="button" className="rz-dial" aria-label={label} onPointerDown={onPointerDown}>
      <svg className="ring" viewBox="0 0 46 46" aria-hidden>
        <circle cx="23" cy="23" r={r} fill="none" stroke="rgba(255,255,255,.16)" strokeWidth="3" />
        <circle cx="23" cy="23" r={r} fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" strokeDasharray={`${c * pct} ${c}`} transform="rotate(-90 23 23)" />
      </svg>
      <span className="tip">{label}</span>
      <span className="pct">{display}</span>
    </button>
  );
}

/** Several glass pieces for the local preview, so the board is not an empty frame. */
export function demoBoard(): GlassCard[] {
  return [
    { id: "drive", kind: "shape", x: 170, y: 36, w: 420, h: 430, radius: 140, shape: "card", title: "Night Drive", caption: "Opening shot. One location.", direction: "vertical", color: "#ffffff", showText: true, url: "" },
    { id: "note", kind: "note", x: 36, y: 36, w: 210, h: 170, radius: 24, shape: "card", title: "Note", caption: "Keep the grade warm.", direction: "horizontal", color: "#ffffff", showText: true, url: "" },
    { id: "link", kind: "link", x: 520, y: 300, w: 210, h: 120, radius: 28, shape: "pill", title: "Link", caption: "rhozeland.com", direction: "horizontal", color: "#ffffff", showText: true, url: "https://rhozeland.com" },
  ];
}

/** The board editor. Autosaves when a release id is passed and the signed-in person can write. */
export default function LiquidBoard({ releaseId, seed, shapeOpen = false }: { releaseId?: string; seed?: GlassCard[]; shapeOpen?: boolean }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const fileKind = useRef<"image" | "video">("image");
  const stageRef = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<StageMode>("live");
  const [playing, setPlaying] = useState(true);
  const [glass, setGlass] = useState(GLASS_DEFAULTS);
  const [cards, setCards] = useState<GlassCard[]>(() => seed?.length ? seed : [blank({})]);
  const [selected, setSelected] = useState<string[]>(() => (seed?.[0] ? [seed[0].id] : []));
  const [shapeOn, setShapeOn] = useState(shapeOpen);
  const [textOn, setTextOn] = useState(false);
  const [linkOn, setLinkOn] = useState(false);
  const [codeOn, setCodeOn] = useState(false);
  const [settingsOn, setSettingsOn] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [notice, setNotice] = useState("");
  const savedIds = useRef<string[]>([]);
  const boardId = useRef<string>("");
  const mediaPath = useRef<Record<string, string>>({});
  const [linkDraft, setLinkDraft] = useState("https://");
  const cardsRef = useRef(cards);
  cardsRef.current = cards;
  const [size, setSize] = useState({ w: 920, h: 846 });
  const drag = useRef<Drag | null>(null);
  const vel = useRef<Record<string, { x: number; y: number; w: number; h: number; r: number }>>({});
  const goal = useRef<Record<string, Partial<GlassCard>>>({});
  const [tick, setTick] = useState(0);
  const filterId = useId().replace(/:/g, "");

  const active = cards.find((c) => c.id === selected[0]) || null;

  useEffect(() => {
    const node = stageRef.current;
    if (!node) return;
    const measure = () => setSize({ w: node.clientWidth || 920, h: node.clientHeight || 846 });
    measure();
    const obs = new ResizeObserver(measure);
    obs.observe(node);
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    if (!releaseId || releaseId === "preview") return;
    let stop = false;
    void (async () => {
      // The board row is keyed by the project. Create it if the first open finds none.
      const found = await supabase.from("rz_boards" as never).select("id").eq("release_id", releaseId).maybeSingle();
      let id = (found.data as { id?: string } | null)?.id || "";
      if (!id) {
        const made = await supabase.from("rz_boards" as never).insert({ id: releaseId, release_id: releaseId } as never).select("id").maybeSingle();
        id = (made.data as { id?: string } | null)?.id || "";
      }
      if (stop || !id) { if (!stop) setNotice("This board is not open for your account."); return; }
      boardId.current = id;
      const listed = await supabase.from("rz_board_items" as never).select("id,type,payload,x,y").eq("board_id", id);
      if (stop || listed.error) return;
      const rows = (listed.data || []) as { id: string; type: string; payload: GlassCard; x: number; y: number }[];
      const next: GlassCard[] = [];
      for (const row of rows) {
        let url = row.payload?.url || "";
        if (isStoredMedia(url)) {
          const signed = await supabase.storage.from("rz-files").createSignedUrl(url, 300);
          if (signed.data?.signedUrl) {
            mediaPath.current[signed.data.signedUrl] = url;
            url = signed.data.signedUrl;
          }
        }
        next.push({ ...row.payload, id: row.id, url, x: row.x ?? row.payload.x, y: row.y ?? row.payload.y });
      }
      savedIds.current = next.map((card) => card.id);
      if (next.length) setCards(next);
    })();
    return () => { stop = true; };
  }, [releaseId]);

  useEffect(() => {
    if (!releaseId || releaseId === "preview") return;
    const handle = window.setTimeout(() => {
      const id = boardId.current;
      if (!id) return;
      const rows = cards.map((c) => ({
        id: c.id,
        board_id: id,
        type: boardItemType(c.kind),
        payload: { ...c, url: mediaPath.current[c.url] || (c.url?.startsWith("blob:") ? "" : c.url) },
        x: Math.round(c.x),
        y: Math.round(c.y),
      }));
      const gone = removedBoardIds(savedIds.current, cards.map((c) => c.id));
      void (async () => {
        if (gone.length) await supabase.from("rz_board_items" as never).delete().in("id", gone);
        const saved = rows.length ? await supabase.from("rz_board_items" as never).upsert(rows as never, { onConflict: "id" }) : { error: null };
        if (!saved.error) savedIds.current = cards.map((c) => c.id);
        setNotice(saved.error ? "The board did not save." : "Saved");
      })();
    }, 700);
    return () => window.clearTimeout(handle);
  }, [cards, releaseId]);

  useEffect(() => {
    let frame = 0;
    let running = true;
    const loop = () => {
      if (!running) return;
      const ids = Object.keys(goal.current);
      if (ids.length) {
        setCards((list) => list.map((c) => {
          const g = goal.current[c.id];
          if (!g) return c;
          const v = vel.current[c.id] || { x: 0, y: 0, w: 0, h: 0, r: 0 };
          const x = springStep(c.x, v.x, g.x ?? c.x, 0.42, 0.68);
          const y = springStep(c.y, v.y, g.y ?? c.y, 0.42, 0.68);
          const w = springStep(c.w, v.w, g.w ?? c.w, 0.38, 0.7);
          const h = springStep(c.h, v.h, g.h ?? c.h, 0.38, 0.7);
          const r = springStep(c.radius, v.r, g.radius ?? c.radius, 0.22, 0.74);
          vel.current[c.id] = { x: x.velocity, y: y.velocity, w: w.velocity, h: h.velocity, r: r.velocity };
          const done = Math.abs((g.x ?? c.x) - x.value) < 0.4 && Math.abs((g.y ?? c.y) - y.value) < 0.4 && Math.abs((g.radius ?? c.radius) - r.value) < 0.4;
          if (done && !drag.current) delete goal.current[c.id];
          return { ...c, x: x.value, y: y.value, w: Math.max(48, w.value), h: Math.max(48, h.value), radius: Math.max(0, r.value) };
        }));
      }
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => { running = false; cancelAnimationFrame(frame); };
  }, []);

  const localPoint = (e: { clientX: number; clientY: number }) => {
    const node = stageRef.current;
    if (!node) return { x: 0, y: 0 };
    const r = node.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * node.clientWidth, y: ((e.clientY - r.top) / r.height) * node.clientHeight };
  };

  useEffect(() => {
    const move = (e: PointerEvent) => {
      const d = drag.current;
      if (!d) return;
      const p = localPoint(e);
      const live = cardsRef.current;
      if (d.kind === "move") {
        const primary = live.find((c) => c.id === d.id);
        if (!primary) return;
        const nx = p.x - d.dx;
        const ny = p.y - d.dy;
        const ox = nx - primary.x;
        const oy = ny - primary.y;
        for (const id of d.ids) {
          const c = live.find((item) => item.id === id);
          if (!c) continue;
          goal.current[id] = { ...(goal.current[id] || {}), x: c.x + ox, y: c.y + oy };
        }
      } else if (d.kind === "resize") {
        let w = d.ow;
        let h = d.oh;
        let x = d.ox;
        let y = d.oy;
        if (d.handle.includes("e")) w = Math.max(64, p.x - d.ox);
        if (d.handle.includes("s")) h = Math.max(64, p.y - d.oy);
        if (d.handle.includes("w")) { w = Math.max(64, d.ox + d.ow - p.x); x = p.x; }
        if (d.handle.includes("n")) { h = Math.max(64, d.oy + d.oh - p.y); y = p.y; }
        goal.current[d.id] = { x, y, w, h };
      } else if (d.kind === "radius") {
        const next = clamp(d.start + (d.y - e.clientY) * 0.8, 0, 400);
        goal.current[d.id] = { ...(goal.current[d.id] || {}), radius: next };
        setCards((list) => list.map((c) => c.id === d.id ? { ...c, shape: "card" } : c));
      } else if (d.kind === "marquee") {
        d.cx = p.x; d.cy = p.y;
        setTick((n) => n + 1);
      } else if (d.kind === "dial") {
        const delta = d.y - e.clientY;
        const max = d.key === "blur" ? 24 : 250;
        setGlass((g) => ({ ...g, [d.key]: clamp(d.start + delta, 0, max) }));
      }
    };
    const up = () => {
      const d = drag.current;
      if (d?.kind === "marquee") {
        const x1 = Math.min(d.x, d.cx), y1 = Math.min(d.y, d.cy), x2 = Math.max(d.x, d.cx), y2 = Math.max(d.y, d.cy);
        if (x2 - x1 > 6) {
          setSelected(cardsRef.current.filter((c) => c.x < x2 && c.x + c.w > x1 && c.y < y2 && c.y + c.h > y1).map((c) => c.id));
        }
      }
      drag.current = null;
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    return () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); };
  }, []);

  const pick = (e: React.PointerEvent, id: string) => {
    e.stopPropagation();
    const p = localPoint(e);
    const c = cards.find((item) => item.id === id);
    if (!c) return;
    const ids = e.shiftKey ? Array.from(new Set([...selected, id])) : selected.includes(id) && selected.length > 1 ? selected : [id];
    setSelected(ids);
    drag.current = { kind: "move", id, dx: p.x - c.x, dy: p.y - c.y, ids };
    for (const item of ids) goal.current[item] = { x: cards.find((n) => n.id === item)!.x, y: cards.find((n) => n.id === item)!.y };
  };

  const setShape = (shape: GlassShape) => {
    if (!active) return;
    const radius = shapeRadius(shape, active.w, active.h);
    setCards((list) => list.map((c) => selected.includes(c.id) ? { ...c, shape } : c));
    for (const id of selected) goal.current[id] = { ...(goal.current[id] || {}), radius };
  };

  const addCard = (over: Partial<GlassCard>) => {
    const card = blank({ x: 80 + (cards.length % 4) * 28, y: 80 + (cards.length % 4) * 24, ...over });
    setCards((list) => [...list, card]);
    setSelected([card.id]);
    return card;
  };

  const onFile = async (file: File) => {
    const kind = fileKind.current;
    let url = URL.createObjectURL(file);
    // Live boards store the file. A blob address would vanish on the next visit.
    if (releaseId && releaseId !== "preview") {
      const path = `${releaseId}/board-${uid()}-${file.name}`;
      const stored = await supabase.storage.from("rz-files").upload(path, file);
      if (stored.error) { setNotice("The file did not save."); return; }
      const signed = await supabase.storage.from("rz-files").createSignedUrl(path, 300);
      url = signed.data?.signedUrl || path;
      mediaPath.current[url] = path;
    }
    addCard({ kind, url, w: 360, h: 280, shape: "card", radius: 28, showText: false, title: file.name.replace(/\.[^.]+$/, "") });
  };

  const plates = useMemo(() => cards.map((c) => ({ ...c, refraction: glass.refraction, dispersion: glass.dispersion, blur: glass.blur })), [cards, glass]);
  const html = boardHtml({ title: "Creator Board", mode, ...glass, cards, inline: true });
  const box = drag.current?.kind === "marquee" ? drag.current : null;
  void tick;

  const patchActive = (patch: Partial<GlassCard>) => {
    if (!active) return;
    setCards((list) => list.map((c) => c.id === active.id ? { ...c, ...patch } : c));
  };

  return (
    <div className="rz-lab-page">
      {/* SVG displacement is the fallback refraction if WebGL is unavailable. The stage uses the shader. */}
      <svg width="0" height="0" aria-hidden style={{ position: "absolute" }}>
        <filter id={filterId} x="-20%" y="-20%" width="140%" height="140%">
          <feTurbulence type="turbulence" baseFrequency="0.012 0.02" numOctaves="2" seed="3" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale={glass.refraction / 8} xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </svg>
      <div className="rz-artboard" style={{ transform: `scale(${zoom})` }} onPointerDown={(e) => {
        if (e.target !== e.currentTarget && !(e.target as HTMLElement).classList.contains("rz-card-layer")) return;
        const p = localPoint(e);
        setSelected([]);
        drag.current = { kind: "marquee", x: p.x, y: p.y, cx: p.x, cy: p.y };
      }}>
        <div ref={stageRef} style={{ position: "absolute", inset: 0 }}>
          <GlassStage width={Math.max(320, size.w)} height={Math.max(320, size.h)} mode={mode} plates={plates} playing={playing} filmUrl={FILM} />
          <div className="rz-card-layer">
            {cards.map((c) => {
              const media = c.kind === "image" || c.kind === "video";
              const radius = c.shape === "circle" ? "50%" : `${c.radius}px`;
              return (
                <div key={c.id} className={`rz-gcard${media ? " media" : ""}`} style={{ left: c.x, top: c.y, width: c.w, height: c.h, borderRadius: radius, color: c.color }} onPointerDown={(e) => pick(e, c.id)}>
                  {c.kind === "image" && c.url && <img src={c.url} alt={c.title || "Board image"} draggable={false} />}
                  {c.kind === "video" && c.url && <video src={c.url} muted playsInline loop autoPlay />}
                  {c.showText && (c.title || c.caption) && (
                    <div className={`copy${c.direction === "vertical" ? " vert" : ""}`}>
                      {c.title && <h3>{c.title}</h3>}
                      {c.caption && <p>{c.caption}</p>}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          <div className="rz-chrome-layer">
            {shapeOn && active && (
              <div className="rz-select" style={{ left: active.x, top: active.y, width: active.w, height: active.h }}>
                {HANDLES.map((h) => {
                  const style: React.CSSProperties = {};
                  if (h.includes("n")) style.top = 0; else if (h.includes("s")) style.top = "100%"; else style.top = "50%";
                  if (h.includes("w")) style.left = 0; else if (h.includes("e")) style.left = "100%"; else style.left = "50%";
                  const cursor = h.length === 2 ? `${h}-resize` : `${h}-resize`;
                  return <i key={h} className="rz-handle" style={{ ...style, cursor }} onPointerDown={(e) => {
                    e.stopPropagation();
                    drag.current = { kind: "resize", id: active.id, handle: h, ox: active.x, oy: active.y, ow: active.w, oh: active.h };
                  }} />;
                })}
                <i className="rz-radius" style={{ left: "50%", top: 18 }} onPointerDown={(e) => {
                  e.stopPropagation();
                  drag.current = { kind: "radius", id: active.id, start: active.radius, y: e.clientY };
                }} />
              </div>
            )}
            {box && <div className="rz-marquee" style={{ left: Math.min(box.x, box.cx), top: Math.min(box.y, box.cy), width: Math.abs(box.cx - box.x), height: Math.abs(box.cy - box.y) }} />}
          </div>
          <p className="rz-status">{notice || (selected.length > 1 ? `${selected.length} selected` : "Creator Board")}</p>
          <div className="rz-rail" onPointerDown={(e) => e.stopPropagation()}>
            <Dial label="Refraction" color="#f78d11" value={Math.min(1, glass.refraction / 100)} display={`${Math.round(glass.refraction)}%`} onPointerDown={(e) => { drag.current = { kind: "dial", key: "refraction", y: e.clientY, start: glass.refraction }; }} />
            <Dial label="Dispersion" color="#3ddc97" value={Math.min(1, glass.dispersion / 100)} display={`${Math.round(glass.dispersion)}%`} onPointerDown={(e) => { drag.current = { kind: "dial", key: "dispersion", y: e.clientY, start: glass.dispersion }; }} />
            <Dial label="Glass blur" color="#d0d0d0" value={glass.blur / 24} display={`${Math.round(glass.blur)} px`} onPointerDown={(e) => { drag.current = { kind: "dial", key: "blur", y: e.clientY, start: glass.blur }; }} />
            <button type="button" className="rz-cog" aria-label="Board settings" onClick={() => setSettingsOn((v) => !v)}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="12" r="3" /><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4" /></svg>
            </button>
          </div>
          {shapeOn && active && (
            <div className="rz-shapebar" onPointerDown={(e) => e.stopPropagation()}>
              {(["card", "square", "pill", "circle"] as GlassShape[]).map((s) => (
                <button key={s} type="button" aria-pressed={active.shape === s} onClick={() => setShape(s)}>{s[0].toUpperCase() + s.slice(1)}</button>
              ))}
              <span className="readout">{sizeReadout(active.w, active.h, active.shape === "circle" ? Math.min(active.w, active.h) / 2 : active.radius)}</span>
            </div>
          )}
          {textOn && (
            <form className="rz-panel" onPointerDown={(e) => e.stopPropagation()} onSubmit={(e) => { e.preventDefault(); setTextOn(false); }}>
              <h2>Edit text</h2>
              <label>Title<input value={active?.title || ""} maxLength={40} onChange={(e) => patchActive({ title: e.target.value, showText: true })} /></label>
              <label>Caption, up to 4 lines<textarea value={active?.caption || ""} maxLength={180} rows={4} onChange={(e) => patchActive({ caption: e.target.value, showText: true })} /></label>
              <div className="row">
                <label>Direction
                  <select value={active?.direction || "vertical"} onChange={(e) => patchActive({ direction: e.target.value as GlassCard["direction"] })}>
                    <option value="vertical">Vertical</option>
                    <option value="horizontal">Horizontal</option>
                  </select>
                </label>
              </div>
              <div className="row">
                <label>Text color<input type="color" value={active?.color || "#ffffff"} onChange={(e) => patchActive({ color: e.target.value })} /></label>
                <button type="button" className="ghost" aria-pressed={!!active?.showText} onClick={() => patchActive({ showText: !active?.showText })}>Text</button>
                <button className="done" type="submit">Done</button>
              </div>
            </form>
          )}
          {settingsOn && (
            <div className="rz-panel rz-settings" onPointerDown={(e) => e.stopPropagation()}>
              <h2>View</h2>
              <label>Zoom {Math.round(zoom * 100)}%<input type="range" min={0.6} max={1.6} step={0.02} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} /></label>
              <button type="button" className="done" onClick={() => { setZoom(1); setSettingsOn(false); }}>Reset view</button>
            </div>
          )}
        </div>
      </div>
      <div className="rz-toolbar" role="toolbar" aria-label="Board tools">
        <button type="button" aria-label={playing ? "Pause" : "Play"} aria-pressed={playing} onClick={() => setPlaying((v) => !v)}>{playing ? "Pause" : "Play"}</button>
        {(["film", "live", "grid", "photo"] as StageMode[]).map((m) => (
          <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)}>{m[0].toUpperCase() + m.slice(1)}</button>
        ))}
        <i className="split" />
        <button type="button" onClick={() => { fileKind.current = "image"; fileRef.current?.click(); }}>Image</button>
        <button type="button" onClick={() => { fileKind.current = "video"; fileRef.current?.click(); }}>Video</button>
        <button type="button" onClick={() => addCard({ kind: "note", showText: true, title: "Note", w: 280, h: 220, radius: 24 })}>Note</button>
        <button type="button" onClick={() => setLinkOn(true)}>Link</button>
        <i className="split" />
        <button type="button" aria-pressed={shapeOn} onClick={() => { setShapeOn((v) => !v); if (!selected.length && cards[0]) setSelected([cards[0].id]); }}>{shapeOn ? "Done" : "Shape"}</button>
        <button type="button" aria-pressed={textOn} onClick={() => { setTextOn((v) => !v); if (!active) addCard({ kind: "text", showText: true, title: "Title", caption: "", w: 340, h: 420 }); }}>Text</button>
        <button type="button" disabled={!selected.length} onClick={() => { setCards((list) => list.filter((c) => !selected.includes(c.id))); setSelected([]); }}>Delete</button>
        <button type="button" className="is-on" onClick={() => setCodeOn(true)}>Export</button>
      </div>
      <input ref={fileRef} type="file" hidden accept="image/*,video/*" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) onFile(f); }} />
      {linkOn && (
        <div className="rz-modal-back" onClick={() => setLinkOn(false)}>
          <form className="rz-modal" onClick={(e) => e.stopPropagation()} onSubmit={(e) => {
            e.preventDefault();
            if (!/^https?:\/\/\S+$/i.test(linkDraft)) { setNotice("Use a full https link"); return; }
            addCard({ kind: "link", url: linkDraft, showText: true, title: "Link", caption: linkDraft.replace(/^https?:\/\//, "").slice(0, 48), w: 300, h: 180, radius: 24 });
            setLinkOn(false);
          }}>
            <h2>Add a link</h2>
            <p>A reference the team and the client can both open.</p>
            <label>Link<input value={linkDraft} onChange={(e) => setLinkDraft(e.target.value)} /></label>
            <div className="row"><button type="button" className="ghost" onClick={() => setLinkOn(false)}>Cancel</button><button className="primary" type="submit">Add link</button></div>
          </form>
        </div>
      )}
      {codeOn && (
        <div className="rz-modal-back" onClick={() => setCodeOn(false)}>
          <div className="rz-modal" onClick={(e) => e.stopPropagation()}>
            <div className="row"><h2>Web component</h2><button type="button" className="ghost" aria-label="Close" onClick={() => setCodeOn(false)}>Close</button></div>
            <p>Paste into an HTML page. Edit the attributes to change the glass. Media uses the address you added.</p>
            <label>Include
              <select defaultValue="inline"><option value="inline">Everything inline</option><option value="cards">Cards only</option></select>
            </label>
            <pre>{html}</pre>
            <div className="row">
              <button type="button" className="ghost" onClick={() => {
                const blob = new Blob([html], { type: "text/html" });
                const a = document.createElement("a");
                a.href = URL.createObjectURL(blob);
                a.download = "creator-board.html";
                a.click();
              }}>Save HTML</button>
              <button type="button" className="primary" onClick={() => { navigator.clipboard?.writeText(html).then(() => setNotice("Copied")).catch(() => setNotice("Copy blocked")); }}>Copy code</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
