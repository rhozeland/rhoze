// Visual Drive browser. Clients only see shared rows. Large videos open a Drive preview.
import { useMemo, useState } from "react";
import { fileMark } from "./client-access";

export type BrowseRow = {
  id: string;
  name: string | null;
  kind: string;
  audience: string;
  drive_file_id?: string | null;
  drive_parent_id?: string | null;
  is_folder?: boolean | null;
  thumbnail_url?: string | null;
  mime_type?: string | null;
};

export default function WorkspaceFiles({
  files, team, preview, onOpen, onToggle,
}: {
  files: BrowseRow[];
  team?: boolean;
  preview?: boolean;
  onOpen: (file: BrowseRow) => void;
  onToggle?: (file: BrowseRow, audience: string) => void;
}) {
  const [stack, setStack] = useState<{ id: string | null; name: string }[]>([{ id: null, name: "Project" }]);
  const parent = stack[stack.length - 1]?.id || null;
  const visible = useMemo(() => files.filter((file) => {
    if (!team && file.audience !== "team_and_client" && file.audience !== "public") return false;
    const here = file.drive_parent_id || null;
    return parent ? here === parent : !here;
  }), [files, parent, team]);

  return (
    <section className="rz-phase1 rz-phase1-card" aria-label="Files">
      <div className="rz-phase1-row">
        <h2>Files</h2>
        <div className="rz-crumb">
          {stack.map((crumb, i) => (
            <button key={`${crumb.id}-${i}`} type="button" onClick={() => setStack(stack.slice(0, i + 1))}>{crumb.name}</button>
          ))}
        </div>
      </div>
      {visible.length === 0 && <p className="rz-phase1-muted">{preview ? "Preview folders appear here." : "No files in this folder yet."}</p>}
      <div className="rz-file-visual">
        {visible.map((file) => (
          <article key={file.id} className="rz-file-tile">
            {file.thumbnail_url ? <img src={file.thumbnail_url} alt="" /> : <i aria-hidden="true">{file.is_folder ? "Dir" : fileMark(file.kind)}</i>}
            <b>{file.name || "File"}</b>
            {team && file.audience !== "team_and_client" && file.audience !== "public" && <span className="rz-team-only">Team only</span>}
            <button type="button" className="rz-phase1-pill quiet" onClick={() => file.is_folder ? setStack([...stack, { id: file.drive_file_id || file.id, name: file.name || "Folder" }]) : onOpen(file)}>
              {file.is_folder ? "Open folder" : "Open"}
            </button>
            {team && onToggle && (
              <button type="button" className="rz-phase1-pill quiet" onClick={() => onToggle(file, file.audience === "team_and_client" ? "team" : "team_and_client")}>
                {file.audience === "team_and_client" ? "Make team only" : "Show client"}
              </button>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}
