// In-app notes for the signed-in person. Deadline reminders land here too.
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

type Note = { id: string; body: string; link: string | null; read_at: string | null };

export default function WorkspaceBell({ preview }: { preview?: boolean }) {
  const [open, setOpen] = useState(false);
  const [notes, setNotes] = useState<Note[]>(preview ? [{ id: "n1", body: "A deadline is coming up on Night Drive.", link: null, read_at: null }] : []);
  useEffect(() => {
    if (preview) return;
    supabase.auth.getUser().then(({ data }) => {
      if (!data.user) return;
      supabase.from("rz_notifications").select("id,body,link,read_at").eq("user_id", data.user.id).order("created_at", { ascending: false }).limit(12)
        .then(({ data: rows }) => setNotes((rows || []) as Note[]));
    });
  }, [preview]);
  const unread = notes.filter((n) => !n.read_at).length;
  return (
    <div className="rz-bell-inline">
      <button type="button" className="rz-phase1-pill quiet rz-notes-on-dark" onClick={() => setOpen((v) => !v)} aria-label="Notifications">
        Notes{unread ? ` (${unread})` : ""}
      </button>
      {unread > 0 && <i className="dot" aria-hidden="true" />}
      {open && (
        <div className="rz-phase1-card" style={{ position: "absolute", right: 0, top: 52, zIndex: 5, width: 280 }}>
          {notes.length === 0 && <p className="rz-phase1-muted">No notes yet.</p>}
          {notes.map((note) => (
            <a key={note.id} href={note.link || "#"} className="rz-phase1-muted">{note.body}</a>
          ))}
        </div>
      )}
    </div>
  );
}
