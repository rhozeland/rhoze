import { useState } from "react";
import { UserRound, UserPlus, Link2, Check, X, CircleCheck } from "lucide-react";
import type { TeamPerson } from "./project-flow";
import { OWNER_KEY, inviteLink, rosterStatus, walletError, type RosterEntry } from "./team-roster";
import "./team.css";

/** Owner's team roster: role, optional Solana wallet (DevNet, format check only) and suggested split per person. */
export default function TeamRoster({ people, roster, slug, onEntry, onRemove, onInvite }: {
  people: (TeamPerson & { id?: string })[]; roster: RosterEntry[]; slug: string | null;
  onEntry: (key: string, patch: Partial<RosterEntry>) => void; onRemove: (key: string) => void; onInvite: () => void;
}) {
  const [copied, setCopied] = useState("");
  const [copyErr, setCopyErr] = useState("");
  const status = rosterStatus(roster);
  const copy = async (key: string) => {
    setCopyErr("");
    try { await navigator.clipboard.writeText(inviteLink(location.origin, slug, key)); setCopied(key); setTimeout(() => setCopied(""), 1800); }
    catch { setCopyErr("Couldn't copy the link. Try again."); }
  };
  return (
    <div className="rz-tm">
      <div className="rz-tm-top">
        <p>Role, wallet and suggested split for everyone on the project.</p>
        <button type="button" className="rz-btn pri" onClick={onInvite}><UserPlus size={20} aria-hidden />Invite collaborator</button>
      </div>
      <ul className="rz-tm-list">
        {roster.map((e) => {
          const person = people.find((p) => p.id === e.key);
          const owner = e.key === OWNER_KEY;
          if (!owner && !person) return null;
          const name = owner ? "You" : person!.display_name;
          const bad = walletError(e.wallet);
          return (
            <li className="rz-tm-row" key={e.key}>
              <div className="rz-tm-who">
                <span className="rz-tile" aria-hidden><UserRound size={24} /></span>
                <div><b>{name}</b><small>{owner ? "Project owner" : person!.email || "Rhozeland creator"}</small></div>
                <span className={`rz-state ${e.state}`}><i aria-hidden />{e.state === "joined" ? "Joined" : "Pending"}</span>
              </div>
              <div className="rz-tm-fields">
                <label>Role<input className="rz-in" aria-label={`Role for ${name}`} maxLength={80} value={e.role} placeholder="e.g. Editor" onChange={(ev) => onEntry(e.key, { role: ev.target.value })} /></label>
                <label className="wallet">Solana wallet · DevNet · optional<input className={`rz-in${bad ? " bad" : ""}`} aria-label={`Solana wallet for ${name}`} aria-invalid={!!bad} maxLength={44} spellCheck={false} value={e.wallet} placeholder="Wallet address" onChange={(ev) => onEntry(e.key, { wallet: ev.target.value.trim() })} /></label>
                <label>Split %<input className="rz-in" aria-label={`Split percent for ${name}`} type="number" inputMode="decimal" min={0} max={100} step="any" value={e.split || ""} placeholder="0" onChange={(ev) => onEntry(e.key, { split: Math.max(0, Math.min(100, Number(ev.target.value) || 0)) })} /></label>
              </div>
              {bad && <p className="rz-tm-err" role="alert">{bad}</p>}
              {!owner && (
                <div className="rz-tm-acts">
                  {e.state === "pending" && <button type="button" disabled={!slug} title={slug ? undefined : "Publish the project to share an invite link"} onClick={() => copy(e.key)}>{copied === e.key ? <Check size={16} aria-hidden /> : <Link2 size={16} aria-hidden />}{copied === e.key ? "Link copied" : "Copy invite link"}</button>}
                  <button type="button" onClick={() => onEntry(e.key, { state: e.state === "joined" ? "pending" : "joined" })}><CircleCheck size={16} aria-hidden />{e.state === "joined" ? "Mark pending" : "Mark joined"}</button>
                  <button type="button" aria-label={`Remove ${name}`} onClick={() => onRemove(e.key)}><X size={16} aria-hidden />Remove</button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {copyErr && <p className="rz-tm-err" role="alert">{copyErr}</p>}
      <div className={`rz-tm-total${status.complete ? " ok" : ""}`} role="status" style={{ ["--w" as any]: `${Math.min(100, status.total)}%` }}>
        <div><span>Suggested split</span><strong>{status.total}%</strong></div>
        <p>{status.complete ? "Complete. Splits add up to 100%." : !status.walletsOk && status.total === 100 ? "Fix the wallet address to complete the roster." : status.remaining > 0 ? `Add ${status.remaining}% more to reach 100%.` : `Over by ${Math.abs(status.remaining)}%. Splits must total 100%.`}</p>
      </div>
      <p className="rz-tm-note">Splits are a planning suggestion. Nothing is paid or sent to a wallet from here.{!slug ? " Invite links work once the project is published." : ""}</p>
    </div>
  );
}
