// Huddle summary, objectives, progress, history, and the on-page recap. Counts come from the board only.
import { useEffect, useState } from "react";
import { analysisOf, decisionList, developersReady, firstName, huddleDateLabel, objectiveProgress, personProgress, recapGroups, type MatrixPerson, type MatrixTask, type TeamObjective } from "../lib/priorityMatrix";
import { RQA_TAGLINE, rqaNumberLabel, rqaStandard } from "../lib/rqaStandards";

type HuddleRecord = {
  id: string;
  title: string;
  held_at: string;
  summary?: string | null;
  decisions?: unknown;
  decision_items?: unknown;
  analysis?: unknown;
  notes_url?: string | null;
  group_key?: string | null;
  rqa_standard?: number | null;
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
  developerMembers?: number;
  developerItems?: number;
  onOpenHistory: (id: string) => void;
  onCloseRecap?: () => void;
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

// One person's recap: name on top, then open work grouped by priority.
function RecapPerson({ person, tasks }: { person: MatrixPerson; tasks: MatrixTask[] }) {
  const groups = recapGroups(tasks, person.id);
  return (
    <article className="pm-recap-card">
      <h4>{firstName(person)}</h4>
      {groups.length === 0 ? <p className="pm-empty">No open items on this board.</p> : groups.map((group) => (
        <section key={group.key} className="pm-recap-group">
          <p className="pm-recap-quad" data-quad={group.key}>{group.label}</p>
          <ul>
            {group.items.map((task) => (
              <li key={task.id}>
                <p className="pm-recap-title">{task.title}</p>
                {task.detail && <p className="pm-recap-detail">{task.detail}</p>}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </article>
  );
}

export default function HuddleInsights({
  huddle, history, roster, tasks, activeId, isAdmin, recapOpen, objectives, onOpenHistory, onCloseRecap, part,
  developerMembers = 0, developerItems = 0,
}: Props) {
  const [detailsOpen, setDetailsOpen] = useState(false);
  // Recap opens on the person whose board is selected. Team view is a toggle.
  const [teamRecap, setTeamRecap] = useState(false);
  const decisions = decisionList(huddle?.decision_items ?? huddle?.decisions);
  const analysis = analysisOf(huddle?.analysis);
  const person = roster.find((row) => row.id === activeId);
  const progress = person ? personProgress(tasks, person.id, huddle?.held_at ?? null) : null;
  const hasAnalysis = analysis.themes.length + analysis.risks.length + analysis.next.length > 0;
  const recapPerson = person ?? roster[0];
  // Team huddles only. A developer huddle, or a huddle with no stored number, shows no card.
  const standard = huddle?.group_key === "developers" ? null : rqaStandard(huddle?.rqa_standard);

  useEffect(() => {
    if (recapOpen) setTeamRecap(!person);
  }, [recapOpen, activeId, person]);

  useEffect(() => {
    if (!recapOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCloseRecap?.();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [recapOpen, onCloseRecap]);

  if (part === "top") {
    return (
      <div className="pm-insights">
        <section className="pm-objective-row" aria-label="Team objectives">
          {objectives.length === 0 ? (
            <p className="pm-empty">No objectives have been saved yet.</p>
          ) : (
            objectives.slice().sort((a, b) => Number(b.is_leading) - Number(a.is_leading) || a.sort_order - b.sort_order).map((objective) => {
              const stats = objectiveProgress(tasks, objective.id);
              const owner = roster.find((row) => row.id === objective.owner_id);
              const pct = stats.total ? Math.round((stats.done / stats.total) * 100) : 0;
              return (
                <article key={objective.id} className={`pm-objective${objective.is_leading ? " is-leading" : ""}`}>
                  {objective.is_leading && <p className="pm-kicker">Leading</p>}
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

        <div className="pm-latest">
          <section className="pm-summary-bar" aria-label="Latest huddle">
            <div>
              <p className="pm-kicker">{huddle ? huddleDateLabel(huddle.held_at) : "No huddle saved yet"}</p>
              <p className="pm-summary">{huddle?.summary || "No summary has been saved for this huddle yet."}</p>
            </div>
            <button type="button" className="pm-btn pm-btn-ghost" aria-expanded={detailsOpen} onClick={() => setDetailsOpen((open) => !open)}>
              {detailsOpen ? "Hide details" : "Decisions and analysis"}
            </button>
          </section>
          {standard && (
            <section className="pm-rqa" aria-label="RQA Standard of the Week">
              <div className="pm-rqa-top">
                <p className="pm-kicker">RQA Standard of the Week</p>
                <p className="pm-rqa-num">{rqaNumberLabel(standard.number)}</p>
              </div>
              <h2>{standard.title}</h2>
              <p className="pm-rqa-line">{standard.standard}</p>
              <p className="pm-rqa-try"><strong>Try this week:</strong> {standard.tryThis}</p>
              <p className="pm-rqa-tag">{RQA_TAGLINE}</p>
            </section>
          )}
        </div>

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
          <div className="pm-recap-layer" onClick={() => onCloseRecap?.()}>
            <section
              className="pm-recap-panel"
              role="dialog"
              aria-modal="true"
              aria-label="Huddle recap"
              onClick={(event) => event.stopPropagation()}
            >
              <header className="pm-recap-head">
                <div>
                  <p className="pm-kicker">{huddle ? huddleDateLabel(huddle.held_at) : "Latest huddle"}</p>
                  <h3>Huddle recap</h3>
                  {standard && <p className="pm-recap-rqa">RQA {rqaNumberLabel(standard.number)}: {standard.title}</p>}
                </div>
                <button type="button" className="pm-btn pm-btn-ghost" onClick={() => onCloseRecap?.()}>Close</button>
              </header>
              <div className="pm-recap-toggle" role="tablist" aria-label="Recap view">
                <button type="button" role="tab" aria-selected={!teamRecap} className="pm-tab" onClick={() => setTeamRecap(false)}>
                  {recapPerson ? firstName(recapPerson) : "This board"}
                </button>
                <button type="button" role="tab" aria-selected={teamRecap} className="pm-tab" onClick={() => setTeamRecap(true)}>
                  Whole team
                </button>
              </div>
              <div className="pm-recap-scroll">
                {huddle?.summary && <p className="pm-summary">{huddle.summary}</p>}
                {(teamRecap ? roster : recapPerson ? [recapPerson] : []).map((row) => (
                  <RecapPerson key={row.id} person={row} tasks={tasks} />
                ))}
              </div>
            </section>
          </div>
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
            <>
            <p className="pm-scroll-hint">Swipe sideways to see every column.</p>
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
            </>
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

      {isAdmin && developersReady(developerMembers, developerItems) && (
        <section className="pm-panel" aria-label="Developers briefing">
          <h3>Developers</h3>
          <p className="pm-empty">{developerMembers} members · {developerItems} items</p>
        </section>
      )}
    </div>
  );
}
