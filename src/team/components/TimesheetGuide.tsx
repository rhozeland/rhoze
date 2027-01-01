// Short how-to for the timesheet standard. Lives on Docs so the team already has a place for updates.
import { Link } from "react-router-dom";

export default function TimesheetGuide() {
  return (
    <section aria-labelledby="timesheet-guide-heading" className="rounded-xl border border-border bg-card p-4 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 id="timesheet-guide-heading" className="text-sm font-semibold">Timesheet standard</h2>
          <p className="text-xs text-muted-foreground mt-1">
            A clear period of work, without logging every twenty minutes. Judge the whole pay period.
          </p>
        </div>
        <Link to={typeof window !== "undefined" && window.location.hash.includes("preview=1") ? "/time?preview=1" : "/time"} className="text-xs font-medium underline underline-offset-2">Open Time &amp; Pay</Link>
      </div>
      <ol className="list-decimal pl-5 space-y-1.5 text-sm">
        <li>Each work block needs a title, a date and hours. Add the task and start and end times when you have them.</li>
        <li>Everything under “More details”, including project, huddle goal and pay type, is optional.</li>
        <li>Proof is optional. A link, Drive file, or upload helps the reviewer with deliverables.</li>
        <li>The wrap-up (highlights, huddle progress, KPIs, blockers, next goals) is optional.</li>
        <li>AI can draft or flag a sheet. You edit it. An admin still approves the hours.</li>
      </ol>
    </section>
  );
}
