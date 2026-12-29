// Project chat. Bubbles, day groups, attachments, and share links.
// Live threads read and write rz_messages. Preview stays on sample rows.
import { useEffect, useRef, useState, type FormEvent } from "react";
import { supabase } from "@/integrations/supabase/client";
import { DEMO_MESSAGES } from "./portal-model";
import { attachmentKind, canPostMessage, groupMessages, shareLinkBody, timeLabel, type ChatRow } from "./message-model";

function previewRows(): ChatRow[] {
  return DEMO_MESSAGES.filter((row) => !("day" in row && row.day)).map((row, i) => ({
    id: row.id,
    body: "body" in row ? String(row.body || "") : "",
    mine: "mine" in row ? Boolean(row.mine) : false,
    created_at: i === 2 ? "2026-12-29T16:02:00" : i === 1 ? "2026-12-28T14:40:00" : "2026-12-28T14:14:00",
    read_at: "read" in row && row.read ? "2026-12-29T12:00:00.000Z" : null,
    attachment_path: "file" in row ? String(row.file || "") : null,
    attachment_url: "thumb" in row ? String(row.thumb || "") : null,
    name: "name" in row ? String(row.name || "") : "Rhozeland",
  }));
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
  const fileRef = useRef<HTMLInputElement>(null);
  const logRef = useRef<HTMLDivElement>(null);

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
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight, behavior: "smooth" });
  }, [rows.length]);

  const post = async (body: string, file?: File | null) => {
    if (!canPostMessage({ signedIn: Boolean(me), reader: true, body, hasFile: Boolean(file) })) return;
    setSending(true);
    if (preview) {
      const url = file ? URL.createObjectURL(file) : null;
      setRows((list) => [...list, {
        id: String(Date.now()), body, mine: true, created_at: new Date().toISOString(), read_at: null,
        attachment_path: file?.name || null, attachment_url: url, name: "You",
      }]);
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
      supabase.functions.invoke("notify-workspace-message", { body: { release_id: releaseId, message_id: inserted.data?.id } }).catch(() => null);
    }
    setSending(false);
  };

  const send = (e: FormEvent) => {
    e.preventDefault();
    void post(text.trim());
  };

  const grouped = groupMessages(rows);

  return (
    <section className="rz-chat" aria-label="Messages">
      <header className="rz-chat-head">
        <span className="rz-avatars" aria-hidden="true"><i>R</i><i>You</i></span>
        <div><b>{title || "Project"}</b><small>Rhozeland</small></div>
      </header>
      <div className="rz-chat-log" ref={logRef}>
        {loading && <div className="rz-skel-card" aria-label="Loading messages"><p>Loading messages.</p></div>}
        {!loading && rows.length === 0 && <p className="rz-chat-empty">No messages yet. Write to Rhozeland below.</p>}
        {grouped.map((item) => item.kind === "day" ? <p key={item.id} className="rz-day">{item.label}</p> : (
          <article key={item.row.id} className={`rz-bubble${item.row.mine ? " mine" : ""}${sending && item.row.id === rows[rows.length - 1]?.id ? " is-new" : ""}`}>
            <i aria-hidden="true">{item.row.mine ? "A" : "R"}</i>
            <div className="txt">
              <strong>{item.row.name || (item.row.mine ? "You" : "Rhozeland")}</strong>
              {item.row.body && <p>{item.row.body}</p>}
              {item.row.attachment_path && (
                <a className="rz-filechip" href={item.row.attachment_url || undefined} target="_blank" rel="noreferrer">
                  {attachmentKind(item.row.attachment_path) === "image" && item.row.attachment_url && <img src={item.row.attachment_url} alt="" />}
                  {attachmentKind(item.row.attachment_path) === "video" && item.row.attachment_url && <video src={item.row.attachment_url} muted />}
                  <span>{item.row.attachment_path.split("/").pop()}</span>
                </a>
              )}
              <small>{timeLabel(item.row.created_at)}{item.row.mine ? (item.row.read_at ? " · Read" : " · Sent") : ""}</small>
            </div>
          </article>
        ))}
      </div>
      {note && <p className="rz-banner" role="alert">{note}</p>}
      <div className="rz-chat-share">
        <button type="button" onClick={() => void post(shareLinkBody("board", title || "Project"))}>Share board</button>
        {deliverableTitle && <button type="button" onClick={() => void post(shareLinkBody("deliverable", deliverableTitle))}>Share deliverable</button>}
      </div>
      <form className="rz-composer" onSubmit={send}>
        <button type="button" className="quiet" aria-label="Attach" onClick={() => fileRef.current?.click()}><svg viewBox="0 0 24 24"><path d="m21 12-8.5 8.5a5 5 0 0 1-7-7L13 6a3.5 3.5 0 0 1 5 5l-7.5 7.5a2 2 0 0 1-3-3L15 8"/></svg></button>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Message Rhozeland" aria-label="Message" />
        <button type="submit" aria-label="Send" disabled={sending}><svg viewBox="0 0 24 24"><path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/></svg></button>
      </form>
      <input ref={fileRef} type="file" hidden accept="image/*,video/*,.pdf,.txt" onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; if (file) void post(text.trim(), file); }} />
    </section>
  );
}
