// Client mood board. Notes, images, and links on a plain canvas.
// Live boards save to rz_boards and rz_board_items. Preview stays in this session.
import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { boardItemType, canEditBoard, demoMoodBoard, isStoredMedia, nextBoardSlot, removedBoardIds, type MoodCard } from "./board-store";

const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2));

export default function ClientMoodBoard({ releaseId, preview }: { releaseId?: string; preview?: boolean }) {
  const [cards, setCards] = useState<MoodCard[]>(preview ? demoMoodBoard() : []);
  const [selected, setSelected] = useState("");
  const [editing, setEditing] = useState(false);
  const [linkOn, setLinkOn] = useState(false);
  const [linkDraft, setLinkDraft] = useState("https://");
  const [notice, setNotice] = useState(preview ? "Preview board" : "");
  const [canEdit, setCanEdit] = useState(Boolean(preview));
  const fileRef = useRef<HTMLInputElement>(null);
  const savedIds = useRef<string[]>([]);
  const boardId = useRef("");
  const mediaPath = useRef<Record<string, string>>({});
  const drag = useRef<{ id: string; dx: number; dy: number } | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const active = cards.find((card) => card.id === selected) || null;

  useEffect(() => {
    if (preview || !releaseId) return;
    let stop = false;
    void (async () => {
      const { data: user } = await supabase.auth.getUser();
      if (!user.user) { if (!stop) { setCanEdit(false); setNotice("Sign in to edit this board."); } return; }
      const reader = await supabase.rpc("rz_release_reader" as never, { _rid: releaseId } as never);
      // If the reader check is unavailable, row security still decides the write.
      const allowed = canEditBoard({ signedIn: true, reader: reader.error ? true : reader.data === true });
      // The board row is keyed by the project. Create it if the first open finds none.
      const found = await supabase.from("rz_boards" as never).select("id").eq("release_id", releaseId).maybeSingle();
      let id = (found.data as { id?: string } | null)?.id || "";
      if (!id) {
        const made = await supabase.from("rz_boards" as never).insert({ id: releaseId, release_id: releaseId } as never).select("id").maybeSingle();
        id = (made.data as { id?: string } | null)?.id || "";
      }
      if (stop) return;
      if (!id || !allowed) {
        setNotice("This board is not open for your account.");
        setCanEdit(false);
        return;
      }
      boardId.current = id;
      setCanEdit(true);
      const listed = await supabase.from("rz_board_items" as never).select("id,type,payload,x,y").eq("board_id", id);
      if (stop || listed.error) return;
      const rows = (listed.data || []) as { id: string; type: string; payload: Partial<MoodCard>; x: number; y: number }[];
      const next: MoodCard[] = [];
      for (const row of rows) {
        let url = row.payload?.url || "";
        if (isStoredMedia(url)) {
          const signed = await supabase.storage.from("rz-files").createSignedUrl(url, 300);
          if (signed.data?.signedUrl) {
            mediaPath.current[signed.data.signedUrl] = url;
            url = signed.data.signedUrl;
          }
        }
        const slot = nextBoardSlot(next.length);
        next.push({
          id: row.id,
          kind: row.type === "image" || row.type === "video" || row.type === "link" ? row.type : "note",
          title: row.payload?.title || "Note",
          caption: row.payload?.caption || "",
          url,
          x: row.x ?? row.payload?.x ?? slot.x,
          y: row.y ?? row.payload?.y ?? slot.y,
          w: row.payload?.w || slot.w,
          h: row.payload?.h || slot.h,
        });
      }
      savedIds.current = next.map((card) => card.id);
      setCards(next);
      setNotice(next.length ? "" : "Add a note, image, or link.");
    })();
    return () => { stop = true; };
  }, [releaseId, preview]);

  useEffect(() => {
    if (preview || !releaseId || !boardId.current || !canEdit) return;
    const handle = window.setTimeout(() => {
      const id = boardId.current;
      const rows = cards.map((card) => ({
        id: card.id,
        board_id: id,
        type: boardItemType(card.kind),
        payload: { ...card, url: mediaPath.current[card.url] || (card.url.startsWith("blob:") ? "" : card.url) },
        x: Math.round(card.x),
        y: Math.round(card.y),
      }));
      const gone = removedBoardIds(savedIds.current, cards.map((card) => card.id));
      void (async () => {
        if (gone.length) await supabase.from("rz_board_items" as never).delete().in("id", gone);
        const saved = rows.length ? await supabase.from("rz_board_items" as never).upsert(rows as never, { onConflict: "id" }) : { error: null };
        if (!saved.error) savedIds.current = cards.map((card) => card.id);
        setNotice(saved.error ? "The board did not save." : "Saved");
      })();
    }, 700);
    return () => window.clearTimeout(handle);
  }, [cards, releaseId, preview, canEdit]);

  useEffect(() => {
    const move = (e: PointerEvent) => {
      const d = drag.current;
      const stage = stageRef.current;
      if (!d || !stage) return;
      const box = stage.getBoundingClientRect();
      const x = e.clientX - box.left + stage.scrollLeft - d.dx;
      const y = e.clientY - box.top + stage.scrollTop - d.dy;
      setCards((list) => list.map((card) => card.id === d.id ? { ...card, x: Math.max(8, x), y: Math.max(8, y) } : card));
    };
    const up = () => { drag.current = null; };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    return () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); };
  }, []);

  const add = (card: MoodCard) => {
    setCards((list) => [...list, card]);
    setSelected(card.id);
    setEditing(card.kind !== "image");
  };

  const addNote = () => {
    const slot = nextBoardSlot(cards.length);
    add({ id: uid(), kind: "note", title: "Note", caption: "Write an idea.", url: "", ...slot });
  };

  const addLink = () => {
    if (!/^https?:\/\/\S+$/i.test(linkDraft)) { setNotice("Use a full https link."); return; }
    const slot = nextBoardSlot(cards.length);
    add({ id: uid(), kind: "link", title: "Link", caption: linkDraft.replace(/^https?:\/\//, "").slice(0, 48), url: linkDraft, ...slot });
    setLinkOn(false);
  };

  const onFile = async (file: File) => {
    const slot = nextBoardSlot(cards.length, { w: 260, h: 180 });
    let url = URL.createObjectURL(file);
    if (releaseId && !preview) {
      const path = `${releaseId}/board-${uid()}-${file.name}`;
      const stored = await supabase.storage.from("rz-files").upload(path, file);
      if (stored.error) { setNotice("The file did not save."); return; }
      const signed = await supabase.storage.from("rz-files").createSignedUrl(path, 300);
      url = signed.data?.signedUrl || path;
      mediaPath.current[url] = path;
    }
    add({ id: uid(), kind: file.type.startsWith("video/") ? "video" : "image", title: file.name.replace(/\.[^.]+$/, ""), caption: "", url, ...slot });
  };

  const patch = (part: Partial<MoodCard>) => {
    if (!active) return;
    setCards((list) => list.map((card) => card.id === active.id ? { ...card, ...part } : card));
  };

  return (
    <section className="rz-mood" aria-label="Mood board">
      <div className="rz-mood-bar">
        <p>{notice || "Drag a card to move it."}</p>
        {canEdit && (
          <div className="rz-mood-tools">
            <button type="button" onClick={addNote}>Add note</button>
            <button type="button" onClick={() => fileRef.current?.click()}>Add image</button>
            <button type="button" onClick={() => setLinkOn(true)}>Add link</button>
            <button type="button" disabled={!active} onClick={() => setEditing(true)}>Edit</button>
            <button type="button" disabled={!active} onClick={() => { setCards((list) => list.filter((card) => card.id !== selected)); setSelected(""); setEditing(false); }}>Delete</button>
          </div>
        )}
      </div>
      <div className="rz-mood-canvas" ref={stageRef} onPointerDown={() => { setSelected(""); setEditing(false); }}>
        {cards.map((card, index) => (
          <article
            key={card.id}
            className={`rz-mood-card is-${card.kind}${selected === card.id ? " is-on" : ""}`}
            style={{ left: card.x, top: card.y, width: card.w, height: card.h, ["--tilt" as string]: `${(index % 3) - 1}deg` }}
            onPointerDown={(e) => {
              e.stopPropagation();
              setSelected(card.id);
              if (!canEdit) return;
              const box = (e.currentTarget.parentElement as HTMLElement).getBoundingClientRect();
              drag.current = { id: card.id, dx: e.clientX - box.left - card.x, dy: e.clientY - box.top - card.y };
            }}
            onDoubleClick={() => canEdit && setEditing(true)}
          >
            {/* A small pin makes the card read as a board piece, not a plain tile. */}
            <i className="rz-mood-pin" aria-hidden="true" />
            {(card.kind === "image" || card.kind === "video") && card.url && (
              card.kind === "video" ? <video src={card.url} muted playsInline /> : <img src={card.url} alt={card.title} draggable={false} />
            )}
            <div className="rz-mood-copy">
              <b>{card.title}</b>
              {card.caption && <p>{card.caption}</p>}
              {card.kind === "link" && <a href={card.url} target="_blank" rel="noreferrer" onPointerDown={(e) => e.stopPropagation()}>Open</a>}
            </div>
          </article>
        ))}
      </div>
      {editing && active && canEdit && (
        <form className="rz-mood-edit" onSubmit={(e) => { e.preventDefault(); setEditing(false); }}>
          <label>Title<input value={active.title} maxLength={40} onChange={(e) => patch({ title: e.target.value })} /></label>
          <label>Note<textarea value={active.caption} maxLength={180} rows={3} onChange={(e) => patch({ caption: e.target.value })} /></label>
          {active.kind === "link" && <label>Link<input value={active.url} onChange={(e) => patch({ url: e.target.value })} /></label>}
          <button type="submit" className="rz-pill">Done</button>
        </form>
      )}
      {linkOn && (
        <form className="rz-mood-edit" onSubmit={(e) => { e.preventDefault(); addLink(); }}>
          <label>Link<input value={linkDraft} onChange={(e) => setLinkDraft(e.target.value)} /></label>
          <div className="rz-estimate-actions">
            <button type="button" className="rz-pill rz-pill--glass" onClick={() => setLinkOn(false)}>Cancel</button>
            <button type="submit" className="rz-pill">Add link</button>
          </div>
        </form>
      )}
      <input ref={fileRef} type="file" hidden accept="image/*,video/*" onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; if (file) void onFile(file); }} />
    </section>
  );
}
