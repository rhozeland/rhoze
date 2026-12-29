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
        <li>Each work block names a project or an internal area, and can point at a huddle goal or task.</li>
        <li>Write one sentence of what you finished. “Worked on site” is too thin; “Exported the review cut” is enough.</li>
        <li>Add proof for deliverables: a link, a Drive file, or an upload. Routine admin can skip proof.</li>
        <li>Before you submit, fill the wrap-up: highlights, huddle progress, 2–3 KPIs, blockers, and next goals.</li>
        <li>AI can draft or flag a sheet. You edit it. An admin still approves the hours.</li>
      </ol>
    </section>
  );
}
