// Huddle summary, objectives, progress, history, and the on-page recap. Counts come from the board only.
import { useState } from "react";
import { analysisOf, decisionList, firstName, huddleDateLabel, objectiveProgress, personProgress, type MatrixPerson, type MatrixTask, type TeamObjective } from "../lib/priorityMatrix";

type HuddleRecord = {
  id: string;
  title: string;
  held_at: string;
  summary?: string | null;
  decisions?: unknown;
  decision_items?: unknown;
  analysis?: unknown;
  notes_url?: string | null;
};

type Props = {
  huddle: HuddleRecord | null;
  history: HuddleRecord[];
  roster: MatrixPerson[];
  tasks: MatrixTask[];
  activeId: string;
  isAdmin: boolean;
  recapOpen: boolean;
  objectives: TeamObjective[];
  onOpenHistory: (id: string) => void;
  part: "top" | "board" | "after";
};

function List({ items }: { items: string[] }) {
  if (items.length === 0) return <p className="pm-empty">Nothing recorded yet.</p>;
  return (
    <ul className="pm-list">
      {items.map((item) => <li key={item}>{item}</li>)}
    </ul>
  );
}

export default function HuddleInsights({
  huddle, history, roster, tasks, activeId, isAdmin, recapOpen, objectives, onOpenHistory, part,
}: Props) {
  const [detailsOpen, setDetailsOpen] = useState(false);
  const decisions = decisionList(huddle?.decision_items ?? huddle?.decisions);
  const analysis = analysisOf(huddle?.analysis);
  const person = roster.find((row) => row.id === activeId);
  const progress = person ? personProgress(tasks, person.id, huddle?.held_at ?? null) : null;
  const hasAnalysis = analysis.themes.length + analysis.risks.length + analysis.next.length > 0;

  if (part === "top") {
    return (
      <div className="pm-insights">
        <section className="pm-objective-row" aria-label="Team objectives">
          {objectives.length === 0 ? (
            <p className="pm-empty">No objectives have been saved yet.</p>
          ) : (
            objectives.slice().sort((a, b) => Number(b.leading) - Number(a.leading) || a.sort_order - b.sort_order).map((objective) => {
              const stats = objectiveProgress(tasks, objective.id);
              const owner = roster.find((row) => row.id === objective.owner_id);
              const pct = stats.total ? Math.round((stats.done / stats.total) * 100) : 0;
              return (
                <article key={objective.id} className={`pm-objective${objective.leading ? " is-leading" : ""}`}>
                  {objective.leading && <p className="pm-kicker">Leading</p>}
                  <h2>{objective.title}</h2>
                  <p className="pm-objective-meta">{owner ? firstName(owner) : "Unassigned"} · {stats.done} of {stats.total} done</p>
                  <div className="pm-progress-track" aria-hidden="true">
                    <div className="pm-progress-fill" style={{ width: `${pct}%` }} />
                  </div>
                </article>
              );
            })
          )}
        </section>

        <section className="pm-summary-bar" aria-label="Latest huddle">
          <div>
            <p className="pm-kicker">{huddle ? huddleDateLabel(huddle.held_at) : "No huddle saved yet"}</p>
            <p className="pm-summary">{huddle?.summary || "No summary has been saved for this huddle yet."}</p>
          </div>
          <button type="button" className="pm-btn pm-btn-ghost" aria-expanded={detailsOpen} onClick={() => setDetailsOpen((open) => !open)}>
            {detailsOpen ? "Hide details" : "Decisions and analysis"}
          </button>
        </section>

        {detailsOpen && (
          <section className="pm-details" aria-label="Decisions and analysis">
            <div>
              <h3>Decisions</h3>
              <List items={decisions} />
            </div>
            <div>
              <h3>Analysis</h3>
              {hasAnalysis ? (
                <>
                  <h4>Themes</h4>
                  <List items={analysis.themes} />
                  <h4>Risks and blockers</h4>
                  <List items={analysis.risks} />
                  <h4>What matters next</h4>
                  <List items={analysis.next} />
                </>
              ) : (
                <p className="pm-empty">No analysis has been saved yet.</p>
              )}
            </div>
            {huddle?.notes_url && <p><a href={huddle.notes_url} target="_blank" rel="noreferrer">Open the huddle notes</a></p>}
          </section>
        )}

        {recapOpen && (
          <section className="pm-panel" aria-label="Huddle recap">
            <h3>Huddle recap</h3>
            <p className="pm-empty">This recap stays on the page. Website email is off, and recaps are shared in Google Chat.</p>
            {huddle?.summary && <p>{huddle.summary}</p>}
            {roster.map((row) => {
              const mine = tasks.filter((task) => (task.assigned_to || task.owner_id) === row.id && !task.done);
              return (
                <div key={row.id} className="pm-recap-person">
                  <h4>{firstName(row)}</h4>
                  {mine.length === 0 ? <p className="pm-empty">No open items on this board.</p> : (
                    <ul className="pm-list">{mine.map((task) => <li key={task.id}>{task.title}{task.detail ? `. ${task.detail}` : ""}</li>)}</ul>
                  )}
                </div>
              );
            })}
          </section>
        )}
      </div>
    );
  }

  if (part === "board") {
    if (!progress || !person) return null;
    return (
      <section className="pm-progress-strip" aria-label={`${firstName(person)} progress`}>
        {progress.open + progress.done === 0 ? (
          <p className="pm-empty">No board items yet. New huddle actions will show up here.</p>
        ) : (
          <>
            <span>{firstName(person)} · {progress.done} done · {progress.open} open</span>
            <span>{progress.carried} carried over</span>
            <span>{progress.overdue} overdue</span>
            <span>{progress.completedSinceHuddle} done since huddle</span>
          </>
        )}
      </section>
    );
  }

  return (
    <div className="pm-insights">
      {isAdmin && (
        <section className="pm-panel" aria-label="Team overview">
          <h3>Team overview</h3>
          {roster.length === 0 ? (
            <p className="pm-empty">No one is on the core huddle roster yet.</p>
          ) : (
            <div className="pm-table-wrap">
              <table className="pm-table">
                <thead>
                  <tr>
                    <th>Person</th>
                    <th>Open</th>
                    <th>Done</th>
                    <th>Carried</th>
                    <th>Overdue</th>
                    <th>Since huddle</th>
                  </tr>
                </thead>
                <tbody>
                  {roster.map((row) => {
                    const stats = personProgress(tasks, row.id, huddle?.held_at ?? null);
                    return (
                      <tr key={row.id}>
                        <td>{firstName(row)}</td>
                        <td>{stats.open}</td>
                        <td>{stats.done}</td>
                        <td>{stats.carried}</td>
                        <td>{stats.overdue}</td>
                        <td>{stats.completedSinceHuddle}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      <section className="pm-panel" aria-label="Huddle history">
        <h3>Past huddles</h3>
        {history.length === 0 ? (
          <p className="pm-empty">No past huddles yet.</p>
        ) : (
          <ul className="pm-history">
            {history.map((row) => (
              <li key={row.id}>
                <button type="button" onClick={() => onOpenHistory(row.id)}>
                  <strong>{huddleDateLabel(row.held_at)}</strong>
                  <span>{row.summary || row.title}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {isAdmin && (
        <section className="pm-panel" aria-label="Developers briefing">
          <h3>Developers</h3>
          <p className="pm-empty">This briefing group is ready for later. No developer members are on it, and it stays off the core team tabs.</p>
        </section>
      )}
    </div>
  );
}
