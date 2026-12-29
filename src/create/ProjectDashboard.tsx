// Overview is one composition: cover, one progress source, then two columns.
import type { ReactNode } from "react";
import { formatDay, nextOpenPhase, phaseProgress, projectMetrics, type MetricInput } from "./workspace-metrics";

type Phase = { id: string; title: string; due_on: string | null; status: string };

export default function ProjectDashboard({
  title,
  cover,
  statusLabel,
  phases,
  paid,
  metrics,
  action,
  children,
  updates,
}: {
  title: string;
  cover?: string | null;
  statusLabel: string;
  phases: Phase[];
  paid: boolean;
  metrics: MetricInput;
  action?: ReactNode;
  children?: ReactNode;
  updates?: ReactNode;
}) {
  const progress = phaseProgress(phases, paid);
  const next = nextOpenPhase(phases, paid);
  const cards = projectMetrics(metrics);
  return (
    <div className="rz-overview">
      {/* The cover is the project's own still. A missing cover keeps the title on ink. */}
      <header className={`rz-project-hero${cover ? "" : " is-plain"}`}>
        {cover ? <img src={cover} alt="" /> : null}
        <div className="rz-project-hero-copy">
          <p>{statusLabel}</p>
          <h1>{title}</h1>
        </div>
      </header>
      <section className="rz-hero-metrics" aria-label="Project progress">
        <div className="rz-hero-progress">
          {progress && (
            <span className="rz-metric-ring" style={{ ["--p" as string]: `${progress.ring}%` }} aria-hidden="true">
              <b>{progress.ring}%</b>
            </span>
          )}
          <div>
            <small>Progress</small>
            <b>{progress ? progress.label : "Plan not posted"}</b>
            <span>{paid ? "Phases done" : "Planned stages"}</span>
          </div>
          {next?.due_on && (
            <div className="rz-hero-due">
              <small>Next date</small>
              <b>{formatDay(next.due_on)}</b>
              <span>{next.title || "Upcoming stage"}</span>
            </div>
          )}
        </div>
        {phases.length > 0 && (
          <ol className="rz-stage-track" aria-label="Stage timeline">
            {phases.map((phase, i) => {
              const done = paid && (phase.status === "done" || phase.status === "approved");
              const now = paid && phase.id === next?.id;
              return (
                <li key={phase.id} className={`${done ? "is-done" : ""}${now ? " is-now" : ""}`}>
                  <i aria-hidden="true">{done ? "✓" : i + 1}</i>
                  <b>{phase.title}</b>
                  <span>{formatDay(phase.due_on) || "Date open"}</span>
                </li>
              );
            })}
          </ol>
        )}
        {action}
      </section>
      <div className="rz-overview-split">
        <div className="rz-overview-main">
          {children}
          {updates}
        </div>
        <aside className="rz-overview-side">
          {cards.length > 0 && (
            <section className="rz-dash-metrics" aria-label="Project metrics">
              {cards.map((card) => (
                <article key={card.id} className="rz-metric">
                  <div>
                    <small>{card.label}</small>
                    <b>{card.value}</b>
                    {card.detail && <span>{card.detail}</span>}
                  </div>
                </article>
              ))}
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
