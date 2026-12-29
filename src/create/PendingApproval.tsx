// The waiting room. The brief is readable. The shared tools stay locked until an admin approves.
import "./approval-flow.css";

export type BriefView = {
  title?: string | null;
  making?: string | null;
  creatorName?: string | null;
  visibility?: string | null;
  categories?: string[] | null;
  timing?: string | null;
};

export function PendingApproval({ brief, href }: { brief: BriefView; href?: string }) {
  const lines = [
    brief.creatorName ? `From ${brief.creatorName}` : "",
    brief.visibility ? `Visibility requested: ${brief.visibility}` : "",
    brief.categories?.length ? `Categories: ${brief.categories.join(", ")}` : "",
    brief.timing ? `Timing: ${brief.timing}` : "",
  ].filter(Boolean);
  return (
    <section className="rz-pending" aria-label="Pending admin approval">
      {/* Yellow chip is the only accent so the waiting state is obvious on paper and in the dark portal. */}
      <p className="rz-pending-kicker">Pending admin approval</p>
      <h1>{brief.title?.trim() || "Your project"}</h1>
      <p>Rhozeland reviews this brief before the shared workspace opens. You can read what you sent while you wait.</p>
      <div className="rz-pending-brief">
        <h2>Submitted brief</h2>
        <p>{brief.making?.trim() || "No description yet."}</p>
        {lines.map((line) => <p key={line}>{line}</p>)}
      </div>
      <p>Messages, files, the roadmap, and the Creator Board open for you and Rhozeland together after approval.</p>
      {/* One next step while the brief waits: go back to the project list. */}
      <a className="rz-pill" href={href || "/dashboard"}>Open dashboard</a>
    </section>
  );
}
