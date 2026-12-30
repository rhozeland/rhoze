// The top of the dashboard: what this person needs today.
// Tasks, huddle goals, timesheet status, and unread updates sit in one strip.
import { Link } from "react-router-dom";

type Task = { id: string; title: string; done?: boolean };
type Goal = { id: string; title: string };

export default function TodayBoard({
  name,
  tasks,
  goals,
  timesheetLabel,
  updates,
  preview,
}: {
  name: string;
  tasks: Task[];
  goals: Goal[];
  timesheetLabel: string;
  updates: string[];
  preview?: boolean;
}) {
  const open = tasks.filter((task) => !task.done).slice(0, 4);
  const timeHref = preview ? "/time?preview=1" : "/time";
  return (
    <section className="today-board" aria-label="Today">
      <div className="today-board__head">
        <div>
          <p className="today-board__kicker">Today</p>
          <h2>{name ? `${name}, here is what matters` : "Here is what matters"}</h2>
        </div>
        <Link className="today-board__action" to={timeHref}>Open timesheet</Link>
      </div>
      <div className="today-board__grid">
        <article>
          <h3>Your tasks</h3>
          {open.length === 0 ? <p>No open tasks on your board.</p> : (
            <ul>{open.map((task) => <li key={task.id}>{task.title}</li>)}</ul>
          )}
        </article>
        <article>
          <h3>Huddle goals</h3>
          {goals.length === 0 ? <p>No huddle goals posted yet.</p> : (
            <ul>{goals.slice(0, 3).map((goal) => <li key={goal.id}>{goal.title}</li>)}</ul>
          )}
        </article>
        <article>
          <h3>Timesheet</h3>
          <p>{timesheetLabel}</p>
        </article>
        <article>
          <h3>Updates</h3>
          {updates.length === 0 ? <p>No new updates.</p> : (
            <ul>{updates.slice(0, 3).map((note) => <li key={note}>{note}</li>)}</ul>
          )}
        </article>
      </div>
    </section>
  );
}
