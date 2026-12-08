import { useState } from "react";
import { Link2, Check, CircleAlert, CircleCheck } from "lucide-react";
import RzSheet from "./RzSheet";

/** Invite a collaborator by email with a role. Saves to the private team list; no email is sent. */
export default function InviteSheet({ roles, taken, link, onInvite, onClose }: {
  roles: string[]; taken: string[]; link: (key: string) => string;
  onInvite: (email: string, role: string) => Promise<string | null>; onClose: () => void;
}) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState(roles[0] || "");
  const [custom, setCustom] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [key, setKey] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const chosen = (custom.trim() || role).trim();
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const value = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return setErr("Enter a valid email address.");
    if (taken.includes(value)) return setErr("That person is already on the team list.");
    if (!chosen) return setErr("Pick a role or type a custom one.");
    setBusy(true); setErr("");
    const saved = await onInvite(value, chosen.slice(0, 80));
    setBusy(false);
    if (!saved) return setErr("The invite could not be saved. Check your connection and try again.");
    setKey(saved);
  };
  const url = key ? link(key) : "";
  const copy = async () => {
    try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1800); }
    catch { setErr("Couldn't copy the link. Select it and copy it by hand."); }
  };
  return (
    <RzSheet title="Invite collaborator" sub={key ? undefined : "Saved to your private team list. No email is sent."} busy={busy} onClose={onClose}>
      {key ? (
        <div className="rz-psheet-done" role="status">
          <div className="rz-psheet-msg ok"><CircleCheck size={20} aria-hidden /><span>Invite saved for {email.trim().toLowerCase()} as {chosen}. They show as pending until you mark them joined.</span></div>
          {url ? <div className="rz-psheet-link"><code>{url}</code><button type="button" className="rz-psheet-btn pri" style={{ minHeight: 40 }} onClick={copy}>{copied ? <Check size={16} aria-hidden /> : <Link2 size={16} aria-hidden />}{copied ? "Link copied" : "Copy invite link"}</button></div>
            : <p>Publish the project to get an invite link. Private projects can't be opened by anyone else.</p>}
          {err && <div className="rz-psheet-msg err" role="alert"><CircleAlert size={20} aria-hidden /><span>{err}</span></div>}
          <div className="rz-psheet-actions" style={{ width: "100%" }}><button type="button" className="rz-psheet-btn" onClick={onClose}>Done</button></div>
        </div>
      ) : (
        <form onSubmit={submit} noValidate>
          <label className="rz-f"><span>Email</span><input className="rz-in" type="email" autoComplete="off" maxLength={200} value={email} placeholder="name@example.com" onChange={(e) => setEmail(e.target.value)} /></label>
          <div className="rz-f" style={{ marginBottom: 16 }}>
            <span style={{ display: "block", marginBottom: 6, fontSize: ".8125rem", fontWeight: 500 }}>Role</span>
            {roles.length > 0 && <div className="rz-chips" role="group" aria-label="Role" style={{ marginBottom: 8 }}>{roles.map((r) => <button key={r} type="button" aria-pressed={!custom.trim() && role === r} onClick={() => { setRole(r); setCustom(""); }}>{r}</button>)}</div>}
            <input className="rz-in" aria-label="Custom role" maxLength={80} value={custom} placeholder={roles.length ? "Or type a custom role" : "e.g. Editor"} onChange={(e) => setCustom(e.target.value)} />
          </div>
          {err && <div className="rz-psheet-msg err" role="alert"><CircleAlert size={20} aria-hidden /><span>{err}</span></div>}
          <div className="rz-psheet-actions"><button type="button" className="rz-psheet-btn" disabled={busy} onClick={onClose}>Cancel</button><button type="submit" className="rz-psheet-btn pri" disabled={busy}>{busy ? "Saving…" : "Save invite"}</button></div>
        </form>
      )}
    </RzSheet>
  );
}
