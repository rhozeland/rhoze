// The client's home. Every project is one glass card. Points are a thank-you balance.
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Shell } from "./shared";
import { isClientProject } from "./client-access";
import { DEMO_ALERTS, DEMO_POINTS, DEMO_PROJECTS, levelTrack, nextAction, progressOf, statusLabel, type DashProject } from "./portal-model";
import "./liquid-board.css";
import "./portal.css";

type Note = { id: string; body: string; link: string | null; read_at: string | null };

export default function ClientDashboard({ demo = false }: { demo?: boolean }) {
  const [open, setOpen] = useState(false);
  const [projects, setProjects] = useState<DashProject[]>(demo ? DEMO_PROJECTS : []);
  const [points, setPoints] = useState(demo ? DEMO_POINTS : 0);
  const [name, setName] = useState(demo ? "Ada" : "");
  const [signedIn, setSignedIn] = useState<boolean | null>(demo ? true : null);
  const [loading, setLoading] = useState(!demo);
  const [loadErr, setLoadErr] = useState("");
  const [notes, setNotes] = useState<Note[]>(demo ? DEMO_ALERTS.map((a) => ({ id: a.id, body: a.body, link: null, read_at: null })) : []);
  const earned = typeof location !== "undefined" && new URLSearchParams(location.search).get("earned") === "1";
  const track = levelTrack(points);
  useEffect(() => {
    if (demo) return;
    const db = supabase as any;
    supabase.auth.getUser().then(async ({ data }) => {
      try {
      const user = data.user;
      setSignedIn(!!user);
      const meta = user?.user_metadata as { display_name?: string; full_name?: string } | undefined;
      const label = String(meta?.display_name || meta?.full_name || user?.email || "").split(/\s|@/)[0];
      if (label) setName(label);
      if (!user) { setProjects([]); setLoading(false); return; }
      // my_releases is owner-scoped, so a signed-in client sees their own rows even before RLS is applied.
      const mine = await supabase.rpc("my_releases");
      const listed = await db.rpc("rz_my_client_projects");
      if (mine.error && listed.error) { setLoadErr("Your projects could not load. Refresh and try again."); setLoading(false); return; }
      const rows = ((listed.data && !listed.error ? listed.data : mine.data) || []).filter(isClientProject);
      setProjects(rows.map((row: any) => ({
        id: row.id, title: row.title || "Untitled", status: row.client_status, cover: row.cover_url, unread: 0, next: nextAction(row.client_status),
      })));
      setLoading(false);
      // Workspace points come from the same ledger as the Rewards page.
      db.rpc("my_rewards").then(({ data }: { data: { balance?: number }[] | { balance?: number } | null }) => {
        const row = Array.isArray(data) ? data[0] : data;
        setPoints(Number(row?.balance ?? 0));
      });
      db.from("rz_notifications").select("id,body,link,read_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(20).then(({ data: alerts }: { data: Note[] | null }) => {
        setNotes(alerts || []);
      });
      } catch {
        setLoadErr("Your projects could not load. Refresh and try again.");
        setLoading(false);
      }
    });
  }, [demo]);
  const unread = notes.filter((n) => !n.read_at).length;
  return (
    <Shell>
      <div className="rz-lab">
        <div className="rz-lab-page">
          <div className="rz-portal">
            <div className="rz-portal-top">
              <div className="rz-portal-hello">
                <div>
                  <h1>Hello{name ? `, ${name}` : ""}</h1>
                  <p>Everything Rhozeland is making with you.</p>
                  <p><a href="/session">Book a content session</a> · <a href="/start">Start a project</a></p>
                </div>
              {signedIn !== false && <div className="rz-bell">
                <button type="button" aria-label="Alerts" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10 21a2 2 0 0 0 4 0"/></svg>
                </button>
                {/* Unread stays on the project cards. The greeting does not add a second accent dot. */}
                {open && (
                  <div className="rz-bell-pop" role="region" aria-label="Alerts">
                    {notes.length === 0 && <p>No alerts yet.</p>}
                    {notes.map((a) => a.link ? <p key={a.id}><a href={a.link}>{a.body}</a></p> : <p key={a.id}>{a.body}</p>)}
                    <p>These stay here even when email is not connected.</p>
                  </div>
                )}
              </div>}
              </div>
              {signedIn !== false && <aside className={`rz-points${earned ? " is-earn" : ""}`} aria-label="Rhoze points">
                <span className="lvl">{track.level}</span>
                <b>{points}</b>
                <p>{track.remain ? `${track.remain} points to ${track.next}.` : "Gold, the top of the house."}</p>
                <p>Rhoze points have no cash value and cannot be withdrawn.</p>
                <div className="rz-level-bar" style={{ ["--p" as string]: `${track.pct}%` }}><i /></div>
              </aside>}
            </div>
            <div className={`rz-dash-list${projects.length >= 3 ? " is-many" : ""}`}>
              {loading && <div className="rz-skel-card" aria-busy="true" aria-label="Loading your projects"><h2>Loading your projects</h2><p>Your briefs, files, and payments load here.</p></div>}
              {loadErr && <div className="rz-empty" role="alert"><h2>Projects did not load</h2><p>{loadErr}</p></div>}
              {signedIn === false && (
                <div className="rz-empty">
                  <h2>Sign in to see your projects</h2>
                  <p>Your briefs, workspace, files, and payments stay on your account.</p>
                  <a className="rz-pill" href="/auth?redirect=/dashboard">Sign in</a>
                </div>
              )}
              {signedIn && !loading && !loadErr && projects.length === 0 && (
                <div className="rz-empty">
                  <h2>No projects yet</h2>
                  <p>Send a brief and Rhozeland will open a shared workspace after approval.</p>
                  <a className="rz-pill" href="/start">Start a project</a>
                  <a className="rz-pill" href="/session">Book a content session</a>
                </div>
              )}
              {projects.map((p) => {
                const href = demo ? (p.id === "preview" ? "/workspace/preview" : p.id === "live-run" ? "/workspace/preview?status=proposal_sent" : "/workspace/preview?status=delivered&tab=deliverables") : `/workspace/${p.id}`;
                return (
                  <article key={p.id} className="rz-dash-card">
                    <a className={`rz-dash-cover${p.cover ? "" : " is-empty"}`} href={href} aria-label={p.title}>
                      {/* A missing cover still fills the card, so the grid never shows a blank hole. */}
                      {p.cover ? <img src={p.cover} alt="" /> : <span aria-hidden="true">{(p.title || "P").slice(0, 1)}</span>}
                      {p.unread > 0 && <span className="rz-badge" aria-label={`${p.unread} unread`}>{p.unread}</span>}
                    </a>
                    <div className="rz-dash-body">
                      <h2>{p.title}</h2>
                      <div className="rz-dash-row">
                        <span className="rz-pill-soft">{statusLabel(p.status)}</span>
                        <div className="rz-ring" style={{ ["--p" as string]: `${progressOf(p.status)}%` }}><span>{progressOf(p.status)}</span></div>
                      </div>
                      <a className="rz-pill" href={href}>{p.next}</a>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </Shell>
  );
}
