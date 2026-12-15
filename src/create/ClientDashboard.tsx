// The client's home. Every project is one glass card. Points are a thank-you balance.
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Shell } from "./shared";
import { DEMO_ALERTS, DEMO_POINTS, DEMO_PROJECTS, levelFor, nextAction, progressOf, statusLabel, type DashProject } from "./portal-model";
import "./liquid-board.css";
import "./portal.css";

export default function ClientDashboard({ demo = false }: { demo?: boolean }) {
  const [open, setOpen] = useState(false);
  const [projects, setProjects] = useState<DashProject[]>(demo ? DEMO_PROJECTS : []);
  const [points, setPoints] = useState(demo ? DEMO_POINTS : 0);
  const earned = typeof location !== "undefined" && new URLSearchParams(location.search).get("earned") === "1";
  useEffect(() => {
    if (demo) return;
    const db = supabase as any;
    db.from("releases").select("id,title,client_status,cover_url").eq("kind", "client").order("updated_at", { ascending: false }).then(({ data }: { data: any[] | null }) => {
      setProjects((data || []).map((row) => ({
        id: row.id, title: row.title || "Untitled", status: row.client_status, cover: row.cover_url, unread: 0, next: nextAction(row.client_status),
      })));
    });
    supabase.auth.getUser().then(({ data }) => {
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
                <h1>Your projects</h1>
                <p>Everything Rhozeland is making with you, in one place.</p>
              </div>
              <div className="rz-bell">
                <button type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)}>Alerts {demo ? DEMO_ALERTS.length : 0}</button>
                {open && (
                  <div className="rz-bell-pop" role="region" aria-label="Alerts">
                    {(demo ? DEMO_ALERTS : []).map((a) => <p key={a.id}>{a.body}</p>)}
                    <p>Email alerts send when the mail service is connected. These stay here either way.</p>
                  </div>
                )}
              </div>
            </div>
            <div className="rz-dash-grid">
              <div className="rz-dash-list">
                {projects.length === 0 && <p>Sign in to see the projects Rhozeland is making with you.</p>}
                {projects.map((p) => (
                  <a key={p.id} className="rz-dash-card" href={demo ? (p.id === "preview" ? "/workspace/preview" : p.id === "live-run" ? "/workspace/preview?status=proposal_sent" : "/workspace/preview?status=delivered&tab=deliverables") : `/workspace/${p.id}`}>
                    <div className="rz-dash-cover">{p.cover ? <img src={p.cover} alt="" /> : null}</div>
                    <div className="rz-dash-body">
                      <h2>{p.title}</h2>
                      <span className="rz-pill-soft">{statusLabel(p.status)}</span>
                      <div className="rz-dash-meta">
                        <div className="rz-ring" style={{ ["--p" as string]: `${progressOf(p.status)}%` }}><span>{progressOf(p.status)}</span></div>
                        <span>{p.next}</span>
                        {p.unread > 0 && <span className="rz-badge" aria-label={`${p.unread} unread`}>{p.unread}</span>}
                      </div>
                    </div>
                  </a>
                ))}
              </div>
              <aside className={`rz-points${earned ? " is-earn" : ""}`} aria-label="Rhoze points">
                <span className="lvl">{levelFor(points)}</span>
                <b>{points}</b>
                <p>Rhoze points. Pay on time, approve quickly, finish a project, or send a friend, and the balance grows. Spend it as credit on the next project.</p>
              </aside>
            </div>
          </div>
        </div>
      </div>
    </Shell>
  );
}
