// Huddle summary, analysis, progress, history, and the on-page recap. Counts come from the board only.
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

export default function HuddleInsights({
  huddle,
  history,
  roster,
  tasks,
  activeId,
  isAdmin,
  recapOpen,
  objectives,
  onOpenHistory,
}: {
  huddle: HuddleRecord | null;
  history: HuddleRecord[];
  roster: MatrixPerson[];
  tasks: MatrixTask[];
  activeId: string;
  isAdmin: boolean;
  recapOpen: boolean;
  objectives: TeamObjective[];
  onOpenHistory: (id: string) => void;
}) {
  const decisions = decisionList(huddle?.decision_items ?? huddle?.decisions);
  const analysis = analysisOf(huddle?.analysis);
  const person = roster.find((row) => row.id === activeId);
  const progress = person ? personProgress(tasks, person.id, huddle?.held_at ?? null) : null;
  const hasAnalysis = analysis.themes.length + analysis.risks.length + analysis.next.length > 0;

  return (
    <div className="pm-insights">
      <section className="pm-panel" aria-label="Team objectives">
        <h3>Major objectives</h3>
        {objectives.length === 0 ? (
          <p className="pm-empty">No objectives have been saved yet.</p>
        ) : (
          <div className="pm-objectives">
            {objectives.slice().sort((a, b) => Number(b.leading) - Number(a.leading) || a.sort_order - b.sort_order).map((objective) => {
              const stats = objectiveProgress(tasks, objective.id);
              const owner = roster.find((row) => row.id === objective.owner_id);
              return (
                <article key={objective.id} className={`pm-objective${objective.leading ? " is-leading" : ""}`}>
                  <p className="pm-kicker">{objective.leading ? "Leading objective" : "Objective"}</p>
                  <h4>{objective.title}</h4>
                  {objective.detail && <p>{objective.detail}</p>}
                  <p className="pm-mark">{owner ? firstName(owner) : "Unassigned"} · {stats.done} of {stats.total} done</p>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section className="pm-huddle" aria-label="Latest huddle">
        <p className="pm-kicker">Latest huddle</p>
        <h2>{huddle ? huddleDateLabel(huddle.held_at) : "No huddle saved yet"}</h2>
        {huddle?.summary ? <p className="pm-summary">{huddle.summary}</p> : <p className="pm-summary">No summary has been saved for this huddle yet.</p>}
        <div className="pm-huddle-grid">
          <div>
            <h3>Decisions</h3>
            {decisions.length > 0 ? (
              <ul>{decisions.map((item) => <li key={item}>{item}</li>)}</ul>
            ) : (
              <p className="pm-empty-light">No decisions recorded yet.</p>
            )}
          </div>
          <div>
            <h3>Analysis</h3>
            {hasAnalysis ? (
              <>
                {analysis.themes.length > 0 && <><p className="pm-mini">Themes</p><ul>{analysis.themes.map((item) => <li key={item}>{item}</li>)}</ul></>}
                {analysis.risks.length > 0 && <><p className="pm-mini">Risks and blockers</p><ul>{analysis.risks.map((item) => <li key={item}>{item}</li>)}</ul></>}
                {analysis.next.length > 0 && <><p className="pm-mini">What matters next</p><ul>{analysis.next.map((item) => <li key={item}>{item}</li>)}</ul></>}
              </>
            ) : (
              <p className="pm-empty-light">No analysis has been saved yet.</p>
            )}
          </div>
        </div>
        {huddle?.notes_url && <p><a href={huddle.notes_url} target="_blank" rel="noreferrer">Open the huddle notes</a></p>}
      </section>

      {progress && person && (
        <section className="pm-panel" aria-label="Your progress">
          <h3>{firstName(person)} progress</h3>
          {progress.open + progress.done === 0 ? (
            <p className="pm-empty">No board items yet. New huddle actions will show up here.</p>
          ) : (
            <dl className="pm-stats">
              <div><dt>Open</dt><dd>{progress.open}</dd></div>
              <div><dt>Done</dt><dd>{progress.done}</dd></div>
              <div><dt>Carried over</dt><dd>{progress.carried}</dd></div>
              <div><dt>Overdue</dt><dd>{progress.overdue}</dd></div>
              <div><dt>Done since huddle</dt><dd>{progress.completedSinceHuddle}</dd></div>
            </dl>
          )}
        </section>
      )}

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
                  <ul>{mine.map((task) => <li key={task.id}>{task.title}{task.detail ? `. ${task.detail}` : ""}</li>)}</ul>
                )}
              </div>
            );
          })}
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
