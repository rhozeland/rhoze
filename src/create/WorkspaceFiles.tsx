// Visual Drive browser. Clients only see shared rows. A card click opens a folder or file.
import { useMemo, useState } from "react";
import { fileTypeLabel } from "./client-access";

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
  const [stack, setStack] = useState<{ id: string | null; name: string }[]>([{ id: null, name: "Project files" }]);
  const parent = stack[stack.length - 1]?.id || null;
  const visible = useMemo(() => files.filter((file) => {
    if (!team && file.audience !== "team_and_client" && file.audience !== "public") return false;
    const here = file.drive_parent_id || null;
    return parent ? here === parent : !here;
  }), [files, parent, team]);

  const open = (file: BrowseRow) => {
    if (file.is_folder) setStack([...stack, { id: file.drive_file_id || file.id, name: file.name || "Folder" }]);
    else onOpen(file);
  };

  return (
    <section className="rz-phase1 rz-phase1-card" aria-label="Files">
      <div className="rz-phase1-row">
        <h2>Files</h2>
        <div className="rz-crumb">
          {stack.map((crumb, i) => (
            <button key={`${crumb.id}-${i}`} type="button" onClick={() => setStack(stack.slice(0, i + 1))}>{crumb.name}{i < stack.length - 1 ? " /" : ""}</button>
          ))}
        </div>
      </div>
      {visible.length === 0 && <p className="rz-phase1-muted">{preview ? "No files in this folder." : "No files in this folder yet."}</p>}
      <div className="rz-file-visual">
        {visible.map((file) => (
          <article
            key={file.id}
            className="rz-file-tile"
            role="button"
            tabIndex={0}
            onClick={() => open(file)}
            onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(file); } }}
          >
            {file.thumbnail_url ? <img src={file.thumbnail_url} alt="" /> : <i className="rz-file-icon" aria-hidden="true">{fileTypeLabel(file.mime_type, file.is_folder)}</i>}
            <b>{file.name || "File"}</b>
            <small>{fileTypeLabel(file.mime_type, file.is_folder)}</small>
            {team && file.audience !== "team_and_client" && file.audience !== "public" && <span className="rz-team-only">Team only</span>}
            {team && onToggle && (
              <button
                type="button"
                className="rz-phase1-pill quiet"
                onClick={(e) => { e.stopPropagation(); onToggle(file, file.audience === "team_and_client" ? "team" : "team_and_client"); }}
              >
                {file.audience === "team_and_client" ? "Make team only" : "Show client"}
              </button>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}
