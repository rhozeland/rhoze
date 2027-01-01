import { Check as PwCheck, Circle as PwCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Shell } from "./shared";
import ProjectWorkspace from "./ProjectWorkspace";
import ClientWorkspace from "./client-workspace";
import { clientPreviewAllowed, workspaceDemoStatus } from "./workspace-gate";
import "./project-content.css";
import "./portal.css";

const previewProject = (status: string) => ({
  id: "preview",
  title: "Night Drive",
  client_status: status,
  kind: "client",
  answers: { making: "A night film, told in one drive.", flow: "designlab", visibility: "private", categories: ["Film & Video"] },
  creator_name: "Ada",
  cover_url: "/images/documentary-frame.jpg",
  slug: null,
});

export default function PrivateWorkspace({ id }: { id: string }) {
  const [project, setProject] = useState<any>(undefined);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const search = typeof location !== "undefined" ? new URLSearchParams(location.search) : new URLSearchParams();
  const demoStatus = workspaceDemoStatus(search.get("demo"));
  const legacyStatus = search.get("status");
  // ?demo=pending|approved|complete paints a local room so the three states can be reviewed with no database.
  const previewWanted = id === "preview" || !!demoStatus;
  const preview = previewWanted && clientPreviewAllowed();
  const contentDayDemo = search.get("demo") === "content-day";
  useEffect(() => {
    // Production never opens the fake Night Drive room.
    if (previewWanted && !preview) { location.replace("/dashboard"); return; }
    if (preview && contentDayDemo) {
      const demo = (() => { try { return JSON.parse(localStorage.getItem("rz-content-day-demo") || "null"); } catch { return null; } })();
      setProject({
        id: "preview",
        title: demo ? `${demo.package_name} at ${demo.spot_name}` : "Content session",
        client_status: demo?.status === "confirmed" ? "deposit_paid" : demo?.status === "deposit_due" ? "deposit_pending" : "pending_approval",
        kind: "client",
        answers: { flow: "content-day", making: "Content session" },
        creator_name: demo?.client_name || "Demo client",
        cover_url: "/covers/cafe-drambuie-16x9.webp",
        slug: null,
      });
      return;
    }
    if (preview) { setProject(previewProject(demoStatus || legacyStatus || "in_production")); return; }
    // The client and a teammate both open this id. Owners still fall back to their own list if the new read is missing.
    supabase.rpc("rz_open_workspace" as never, { p_id: id } as never).then(async ({ data, error }) => {
      if (!error && data) { setProject(data); return; }
      const mine = await supabase.rpc("my_releases");
      const row = mine.error ? null : mine.data?.find((r) => r.id === id) || null;
      setProject(row);
      if (!row) {
        setError(error ? "Sign in with the client account, or a Rhozeland team account, to open this workspace." : "This workspace is not on your account. Open Dashboard, or start a project.");
        setProject(null);
      }
    });
  }, [id, preview, previewWanted, demoStatus, legacyStatus, contentDayDemo]);
  if (previewWanted && !preview) return null;
  const makePrivate = async () => {
    if (!window.confirm("Remove this project from Discover and make it private?")) return;
    setBusy(true); setError("");
    const { error } = await supabase.rpc("release_make_private", { p_id: id });
    setBusy(false);
    if (error) { setError("Couldn't change project visibility. Try again."); return; }
    setProject((r: any) => ({ ...r, status: "draft" }));
  };
  const publish = async () => {
    if (!window.confirm("Publish this project's cover, description and enabled sections to Discover? Your team email shortlist stays private.")) return;
    setBusy(true); setError("");
    const { data, error } = await supabase.rpc("release_publish", { p_id: id, p_token: localStorage.getItem("rz_release_token") || "" });
    setBusy(false);
    if (error) { setError(/title/.test(error.message) ? "Add a project name before publishing." : "Couldn't publish. Try again."); return; }
    location.href = `/release/${data}`;
  };
  // Hold the shared-room decision until the record arrives, so a client project does not flash the creator editor.
  // Preview rooms also wait, otherwise the sample Night Drive status sticks after a content-session demo loads.
  if (project === undefined) return <Shell><div className="rz-lab"><div className="rz-lab-page"><div className="rz-skel-card" aria-busy="true" aria-label="Loading workspace"><h2>Opening the workspace</h2><p>Your project, files, and payments load here.</p></div></div></div></Shell>;
  // Client briefs use the shared room. Preview and demo queries never touch the database.
  if (preview || project?.kind === "client" || project?.answers?.flow === "designlab" || project?.client_status === "pending_approval") {
    const model = preview ? (project || previewProject(demoStatus || legacyStatus || "in_production")) : project;
    return <Shell><ClientWorkspace project={model} preview={preview} /></Shell>;
  }
  // A missing workspace gets a finished card and a next step, not a loose error line.
  if (!project) {
    return (
      <Shell>
        <div className="rz-lab"><div className="rz-lab-page">
          <div className="rz-empty" role="alert">
            <h2>Workspace unavailable</h2>
            <p>{error || "This workspace is not on your account. Open Dashboard, or start a project."}</p>
            <a className="rz-pill" href="/dashboard">Open dashboard</a>
          </div>
        </div></div>
      </Shell>
    );
  }
  return <Shell><div className="rz-private-head">
    {project && <div className="rz-actions"><Button variant="outline" asChild><a href={`/create.html?draft=${id}`}>Edit project</a></Button>{project.status !== "published" && <Button variant="outline" disabled={busy} onClick={publish}>{busy ? "Publishing…" : "Publish to Discover"}</Button>}{project.status === "published" && <Button variant="outline" disabled={busy} onClick={makePrivate}>Make private</Button>}<Button variant="ghost" asChild><a href="/me">My profile</a></Button></div>}
  </div>{project && <p className="rz-ws-publish">{project.status === "published" ? <><b>Live on Discover</b><a href={`/release/${project.slug}`}>View public page</a></> : <><b>Private. Only you can see this.</b><span>To publish:</span><span className={project.title?.trim() ? "ok" : "todo"}>{project.title?.trim() ? <PwCheck size={14} aria-hidden /> : <PwCircle size={14} aria-hidden />} Project name</span><span className={(project.milestones || []).length ? "ok" : "todo"}>{(project.milestones || []).length ? <PwCheck size={14} aria-hidden /> : <PwCircle size={14} aria-hidden />} At least one roadmap phase</span></>}</p>}{project === undefined ? <p>Loading…</p> : project ? <ProjectWorkspace r={project} onSaved={setProject} /> : <p>Sign in to the project owner's account to open this workspace.</p>}{error && <p role="alert">{error}</p>}</Shell>;
}