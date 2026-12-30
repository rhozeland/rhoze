// Overview is one composition: cover, real metrics, one stage timeline, then the estimate.
import type { ReactNode } from "react";
import { formatDay, nextOpenPhase, phaseProgress, projectMetrics, type MetricInput } from "./workspace-metrics";

type Phase = { id: string; title: string; due_on: string | null; status: string };

export default function ProjectDashboard({
  title,
  cover,
  coverFocus = "68% 12%",
  statusLabel,
  phases,
  paid,
  metrics,
  children,
  updates,
  phaseActions,
}: {
  title: string;
  cover?: string | null;
  coverFocus?: string;
  statusLabel: string;
  phases: Phase[];
  paid: boolean;
  metrics: MetricInput;
  children?: ReactNode;
  updates?: ReactNode;
  phaseActions?: ReactNode;
}) {
  const progress = phaseProgress(phases, paid);
  const next = nextOpenPhase(phases, paid);
  const cards = projectMetrics(metrics);
  return (
    <div className="rz-overview">
      {/* The cover keeps the face in frame. A missing cover is a short ink band with the mark and title. */}
      <header className={`rz-project-hero${cover ? "" : " is-plain"}`}>
        {cover ? <img src={cover} alt="" style={{ objectPosition: coverFocus }} /> : <img className="rz-project-mark" src="/images/logo-white.webp" alt="" />}
        <div className="rz-project-hero-copy">
          <p>{statusLabel}</p>
          <h1>{title}</h1>
        </div>
      </header>
      {/* Real counts sit first. Nothing here is a guessed return. */}
      <section className="rz-hero-metrics" aria-label="Project metrics">
        <div className="rz-hero-progress">
          {progress && (
            <span className="rz-metric-ring" style={{ ["--p" as string]: `${progress.ring}%` }} aria-hidden="true">
              <b>{progress.ring}%</b>
            </span>
          )}
          <div>
            <small>Progress</small>
            {progress ? (
              <>
                <b>{progress.label}</b>
                <span>{paid ? "Phases done" : "Planned stages"}</span>
              </>
            ) : (
              // No stages yet. One readable sentence, and no empty "Phases done" label.
              <p className="rz-plan-empty">Your plan shows here once the stages are posted.</p>
            )}
          </div>
          {next?.due_on && (
            <div className="rz-hero-due">
              <small>Next date</small>
              <b>{formatDay(next.due_on)}</b>
              <span>{next.title || "Upcoming stage"}</span>
            </div>
          )}
        </div>
        {cards.length > 0 && (
          <div className="rz-metric-strip">
            {cards.map((card) => (
              <article key={card.id} className="rz-metric">
                <div>
                  <small>{card.label}</small>
                  <b>{card.value}</b>
                  {card.detail && <span>{card.detail}</span>}
                </div>
              </article>
            ))}
          </div>
        )}
        {/* One timeline only. The old roadmap list repeated these same dates. */}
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
                  <em>{paid ? (done ? "Done" : now ? "Now" : "Upcoming") : "Planned"}</em>
                </li>
              );
            })}
          </ol>
        )}
        {phaseActions}
      </section>
      <div className="rz-overview-split">
        <div className="rz-overview-main">
          {children}
          {updates}
        </div>
      </div>
    </div>
  );
}
