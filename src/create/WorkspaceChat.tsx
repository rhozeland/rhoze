// Project chat. Grouped bubbles, large attachment previews, and an attach menu.
// Live threads read and write rz_messages. Preview stays on sample rows.
import { useEffect, useRef, useState, type FormEvent } from "react";
import { supabase } from "@/integrations/supabase/client";
import { attachmentKind, canPostMessage, groupMessages, parseShare, shareLinkBody, timeLabel, type ChatRow } from "./message-model";

function previewRows(): ChatRow[] {
  // The viewer is the client. Their lines sit on the right.
  return [
    { id: "a", body: "The opening shot is in. Have a look when you can.", mine: false, created_at: "2026-12-28T14:14:00", name: "Rhozeland" },
    { id: "b", body: "Love the colour. Can the sky sit a little lower?", mine: true, created_at: "2026-12-28T14:40:00", read_at: "2026-12-29T12:00:00.000Z", name: "You" },
    { id: "b2", body: "The first frame can stay as it is.", mine: true, created_at: "2026-12-28T14:41:00", read_at: "2026-12-29T12:00:00.000Z", name: "You" },
    { id: "c", body: "Done. The new version is in Deliverables.", mine: false, created_at: "2026-12-29T16:02:00", attachment_path: "Opening-v2.jpg", attachment_url: "/images/cozal-holy-water-thumb.webp", name: "Rhozeland" },
  ];
}

export default function WorkspaceChat({
  releaseId, title, preview, deliverableTitle,
}: {
  releaseId: string;
  title?: string;
  preview?: boolean;
  deliverableTitle?: string;
}) {
  const [rows, setRows] = useState<ChatRow[]>(preview ? previewRows() : []);
  const [text, setText] = useState("");
  const [me, setMe] = useState(preview ? "preview" : "");
  const [loading, setLoading] = useState(!preview);
  const [sending, setSending] = useState(false);
  const [note, setNote] = useState("");
  const [menu, setMenu] = useState(false);
  const [freshId, setFreshId] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const room = preview ? "/workspace/preview" : `/workspace/${releaseId}`;

  const sign = async (path: string | null | undefined) => {
    if (!path || path.startsWith("/") || path.startsWith("http")) return path || null;
    const signed = await supabase.storage.from("rz-files").createSignedUrl(path, 120);
    return signed.data?.signedUrl || null;
  };

  useEffect(() => {
    if (preview) return;
    let on = true;
    const bag: { channel: ReturnType<typeof supabase.channel> | null } = { channel: null };
    supabase.auth.getUser().then(async ({ data }) => {
      const uid = data.user?.id || "";
      if (on) setMe(uid);
      if (!uid) { if (on) setLoading(false); return; }
      const listed = await (supabase as any).from("rz_messages").select("id,body,author_id,created_at,read_at,attachment_path").eq("release_id", releaseId).order("created_at");
      const next: ChatRow[] = [];
      for (const row of listed.data || []) {
        next.push({
          id: row.id,
          body: row.body,
          mine: row.author_id === uid,
          created_at: row.created_at,
          read_at: row.read_at,
          attachment_path: row.attachment_path,
          attachment_url: await sign(row.attachment_path),
          name: row.author_id === uid ? "You" : "Rhozeland",
        });
      }
      if (!on) return;
      setRows(next);
      setLoading(false);
      // Mark the other person's messages read when this thread is open.
      void supabase.rpc("rz_mark_messages_read" as never, { p_release: releaseId } as never);
      bag.channel = supabase.channel(`rz-messages-${releaseId}`).on("postgres_changes", { event: "INSERT", schema: "public", table: "rz_messages", filter: `release_id=eq.${releaseId}` }, async (payload) => {
        const row = payload.new as { id: string; body: string; author_id: string; created_at: string; read_at: string | null; attachment_path: string | null };
        const url = await sign(row.attachment_path);
        setRows((list) => list.some((item) => item.id === row.id) ? list : [...list, {
          id: row.id, body: row.body, mine: row.author_id === uid, created_at: row.created_at, read_at: row.read_at,
          attachment_path: row.attachment_path, attachment_url: url, name: row.author_id === uid ? "You" : "Rhozeland",
        }]);
      }).subscribe();
    });
    return () => { on = false; if (bag.channel) supabase.removeChannel(bag.channel); };
  }, [releaseId, preview]);

  useEffect(() => {
    // A short thread stays at the top, so the first bubble and the day label stay in view.
    // A tall thread, or a new send, moves to the latest line so the composer stays with the newest note.
    const log = logRef.current;
    if (!log) return;
    const tall = log.scrollHeight > log.clientHeight + 8;
    if (freshId || tall) log.scrollTo({ top: log.scrollHeight, behavior: freshId ? "smooth" : "auto" });
  }, [rows.length, freshId]);

  const post = async (body: string, file?: File | null) => {
    if (!canPostMessage({ signedIn: Boolean(me), reader: true, body, hasFile: Boolean(file) })) return;
    setSending(true);
    setMenu(false);
    if (preview) {
      const url = file ? URL.createObjectURL(file) : null;
      const id = String(Date.now());
      setRows((list) => [...list, {
        id, body, mine: true, created_at: new Date().toISOString(), read_at: null,
        attachment_path: file?.name || null, attachment_url: url, name: "You",
      }]);
      setFreshId(id);
      setText("");
      setSending(false);
      return;
    }
    let path: string | null = null;
    if (file) {
      path = `${releaseId}/chat-${Date.now()}-${file.name}`;
      const stored = await supabase.storage.from("rz-files").upload(path, file);
      if (stored.error) { setNote("The attachment did not save."); setSending(false); return; }
    }
    const inserted = await (supabase as any).from("rz_messages").insert({ release_id: releaseId, author_id: me, body: body || file?.name || "", attachment_path: path }).select("id").maybeSingle();
    if (inserted.error) setNote("The message did not send.");
    else {
      setText("");
      if (inserted.data?.id) setFreshId(String(inserted.data.id));
      supabase.functions.invoke("notify-workspace-message", { body: { release_id: releaseId, message_id: inserted.data?.id } }).catch(() => null);
    }
    setSending(false);
  };

  const send = (e: FormEvent) => {
    e.preventDefault();
    void post(text.trim());
  };

  const grouped = groupMessages(rows);
  const lastMine = [...rows].reverse().find((row) => row.mine);

  return (
    <section className="rz-chat" aria-label="Messages">
      <header className="rz-chat-head">
        <span className="rz-avatars" aria-hidden="true"><i>R</i><i>Y</i></span>
        <div><b>{title || "Project"}</b><small>Rhozeland</small></div>
      </header>
      <div className="rz-chat-log" ref={logRef}>
        {loading && <div className="rz-skel-card" aria-label="Loading messages"><p>Loading messages.</p></div>}
        {!loading && rows.length === 0 && <p className="rz-chat-empty">No messages yet. Write to Rhozeland below.</p>}
        {grouped.map((item) => item.kind === "day" ? <p key={item.id} className="rz-day">{item.label}</p> : (
          <div key={item.id} className={`rz-cluster${item.mine ? " mine" : ""}`}>
            {!item.mine && <p className="rz-cluster-name">{item.name}</p>}
            {item.rows.map((row, index) => {
              const share = parseShare(row.body);
              const last = index === item.rows.length - 1;
              const kind = attachmentKind(row.attachment_path);
              return (
                <article key={row.id} className={`rz-bubble${row.mine ? " mine" : ""}${row.id === freshId ? " is-new" : ""}`}>
                  {last && <i aria-hidden="true">{row.mine ? "Y" : "R"}</i>}
                  {!last && <i className="rz-bubble-gap" aria-hidden="true" />}
                  <div className="txt">
                    {share ? (
                      <a className="rz-share-card" href={share.href}>{share.kind === "board" ? "Board" : "Deliverable"} · {share.label}</a>
                    ) : row.body ? <p>{row.body}</p> : null}
                    {row.attachment_path && (
                      <a className={`rz-filechip${kind === "image" || kind === "video" ? " is-media" : ""}`} href={row.attachment_url || undefined} target="_blank" rel="noreferrer">
                        {kind === "image" && row.attachment_url && <img src={row.attachment_url} alt="" />}
                        {kind === "video" && row.attachment_url && <video src={row.attachment_url} muted controls />}
                        {kind === "file" && <span>{row.attachment_path.split("/").pop()}</span>}
                      </a>
                    )}
                  </div>
                </article>
              );
            })}
            <small className="rz-cluster-meta">
              {timeLabel(item.rows[item.rows.length - 1].created_at)}
              {item.mine && item.rows[item.rows.length - 1].id === lastMine?.id ? (item.rows[item.rows.length - 1].read_at ? " · Read" : " · Sent") : ""}
            </small>
          </div>
        ))}
      </div>
      {note && <p className="rz-banner" role="alert">{note}</p>}
      <form className="rz-composer" onSubmit={send}>
        <div className="rz-attach">
          <button type="button" className="quiet" aria-label="Attach" aria-expanded={menu} onClick={() => setMenu((v) => !v)}>
            <svg viewBox="0 0 24 24"><path d="m21 12-8.5 8.5a5 5 0 0 1-7-7L13 6a3.5 3.5 0 0 1 5 5l-7.5 7.5a2 2 0 0 1-3-3L15 8"/></svg>
          </button>
          {menu && (
            <div className="rz-attach-menu" role="menu">
              <button type="button" role="menuitem" onClick={() => fileRef.current?.click()}>Photo or file</button>
              <button type="button" role="menuitem" onClick={() => void post(shareLinkBody("board", title || "Project", `${room}?tab=board`))}>Share board</button>
              {deliverableTitle && <button type="button" role="menuitem" onClick={() => void post(shareLinkBody("deliverable", deliverableTitle, `${room}?tab=files`))}>Share deliverable</button>}
            </div>
          )}
        </div>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Message Rhozeland" aria-label="Message" />
        <button type="submit" aria-label="Send" disabled={sending}><svg viewBox="0 0 24 24"><path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/></svg></button>
      </form>
      <input ref={fileRef} type="file" hidden accept="image/*,video/*,.pdf,.txt" onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; setMenu(false); if (file) void post(text.trim(), file); }} />
    </section>
  );
}
