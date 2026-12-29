// Overview metrics. Each card appears only when the project has that data.
import { projectMetrics, type MetricInput } from "./workspace-metrics";

export default function ProjectDashboard({ input }: { input: MetricInput }) {
  const cards = projectMetrics(input);
  if (!cards.length) return null;
  return (
    <section className="rz-dash-metrics" aria-label="Project metrics">
      {cards.map((card) => (
        <article key={card.id} className="rz-metric">
          {typeof card.ring === "number" && (
            <span className="rz-metric-ring" style={{ ["--p" as string]: `${card.ring}%` }} aria-hidden="true"><b>{card.ring}%</b></span>
          )}
          <div>
            <small>{card.label}</small>
            <b>{card.value}</b>
            {card.detail && card.id !== "progress" && <span>{card.detail}</span>}
          </div>
        </article>
      ))}
    </section>
  );
}
