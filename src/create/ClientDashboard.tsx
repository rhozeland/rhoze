// The client's home. Every project is one glass card. Points are a thank-you balance.
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Shell } from "./shared";
import { DEMO_ALERTS, DEMO_POINTS, DEMO_PROJECTS, levelTrack, nextAction, progressOf, statusLabel, type DashProject } from "./portal-model";
import "./liquid-board.css";
import "./portal.css";

export default function ClientDashboard({ demo = false }: { demo?: boolean }) {
  const [open, setOpen] = useState(false);
  const [projects, setProjects] = useState<DashProject[]>(demo ? DEMO_PROJECTS : []);
  const [points, setPoints] = useState(demo ? DEMO_POINTS : 0);
  const [name, setName] = useState(demo ? "Ada" : "");
  const earned = typeof location !== "undefined" && new URLSearchParams(location.search).get("earned") === "1";
  const track = levelTrack(points);
  useEffect(() => {
    if (demo) return;
    const db = supabase as any;
    db.from("releases").select("id,title,client_status,cover_url").eq("kind", "client").order("updated_at", { ascending: false }).then(({ data }: { data: any[] | null }) => {
      setProjects((data || []).map((row) => ({
        id: row.id, title: row.title || "Untitled", status: row.client_status, cover: row.cover_url, unread: 0, next: nextAction(row.client_status),
      })));
    });
    supabase.auth.getUser().then(({ data }) => {
      const meta = data.user?.user_metadata as { display_name?: string; full_name?: string } | undefined;
      const label = String(meta?.display_name || meta?.full_name || data.user?.email || "").split(/\s|@/)[0];
      if (label) setName(label);
      if (!data.user) return;
      db.from("rz_points_ledger").select("points").eq("user_id", data.user.id).then(({ data: rows }: { data: { points: number }[] | null }) => {
        setPoints((rows || []).reduce((sum, row) => sum + Number(row.points || 0), 0));
      });
    });
  }, [demo]);
  return (
    <Shell>
      <div className="rz-lab">
        <div className="rz-lab-page">
          <div className="rz-portal">
            <div className="rz-portal-top">
              <div>
                <h1>Hello{name ? `, ${name}` : ""}</h1>
                <p>Everything Rhozeland is making with you.</p>
              </div>
              <aside className={`rz-points${earned ? " is-earn" : ""}`} aria-label="Rhoze points">
                <span className="lvl">{track.level}</span>
                <b>{points}</b>
                <p>{track.remain ? `${track.remain} points to ${track.next}` : "Gold, the top of the house."} Spend them as credit on the next project.</p>
                <div className="rz-level-bar" style={{ ["--p" as string]: `${track.pct}%` }}><i /></div>
              </aside>
              <div className="rz-bell">
                <button type="button" aria-label="Alerts" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10 21a2 2 0 0 0 4 0"/></svg>
                </button>
                {(demo ? DEMO_ALERTS.length : 0) > 0 && <i className="rz-bell-dot" />}
                {open && (
                  <div className="rz-bell-pop" role="region" aria-label="Alerts">
                    {(demo ? DEMO_ALERTS : []).map((a) => <p key={a.id}>{a.body}</p>)}
                    <p>Email alerts send when the mail service is connected. These stay here either way.</p>
                  </div>
                )}
              </div>
            </div>
            <div className="rz-dash-list">
              {projects.length === 0 && <p>Sign in to see the projects Rhozeland is making with you.</p>}
              {projects.map((p) => {
                const href = demo ? (p.id === "preview" ? "/workspace/preview" : p.id === "live-run" ? "/workspace/preview?status=proposal_sent" : "/workspace/preview?status=delivered&tab=deliverables") : `/workspace/${p.id}`;
                return (
                  <article key={p.id} className="rz-dash-card">
                    <a className="rz-dash-cover" href={href} aria-label={p.title}>
                      {p.cover ? <img src={p.cover} alt="" /> : null}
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
