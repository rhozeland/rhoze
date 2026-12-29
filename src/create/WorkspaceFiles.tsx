// Visual Drive browser. Clients only see shared rows. A row opens a folder or file.
import { useMemo, useState } from "react";
import { fileShowsThumb, fileTypeLabel } from "./client-access";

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

/** Drawn type marks. The row never uses the words File or Folder as the picture. */
function FileGlyph({ file }: { file: BrowseRow }) {
  if (fileShowsThumb(file.mime_type, file.thumbnail_url)) {
    return <img src={file.thumbnail_url || ""} alt="" />;
  }
  const type = String(file.mime_type || "");
  const kind = file.is_folder ? "folder" : type.startsWith("video/") ? "video" : type.startsWith("image/") ? "image" : type.includes("pdf") ? "pdf" : "doc";
  return (
    <svg className="rz-file-glyph" viewBox="0 0 32 32" aria-hidden="true">
      {kind === "folder" && <path d="M4 9.5A2.5 2.5 0 0 1 6.5 7H13l2 2.5h10.5A2.5 2.5 0 0 1 28 12v11.5A2.5 2.5 0 0 1 25.5 26h-19A2.5 2.5 0 0 1 4 23.5Z" />}
      {kind === "video" && <><rect x="4" y="8" width="18" height="16" rx="2" /><path d="m22 13 6-3v12l-6-3Z" /></>}
      {kind === "image" && <><rect x="5" y="7" width="22" height="18" rx="2" /><circle cx="12" cy="13" r="2" /><path d="m8 22 6-6 4 4 3-3 5 5" /></>}
      {kind === "pdf" && <><path d="M9 4h10l6 6v18H9Z" /><path d="M19 4v6h6" /><path d="M12 18h8M12 22h6" /></>}
      {kind === "doc" && <><path d="M9 4h10l6 6v18H9Z" /><path d="M19 4v6h6" /><path d="M12 16h8M12 20h8M12 24h5" /></>}
    </svg>
  );
}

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
        <div className="rz-crumb">
          {stack.map((crumb, i) => (
            <button key={`${crumb.id}-${i}`} type="button" onClick={() => setStack(stack.slice(0, i + 1))}>{crumb.name}{i < stack.length - 1 ? " /" : ""}</button>
          ))}
        </div>
      </div>
      {visible.length === 0 && <p className="rz-phase1-muted">{preview ? "No files in this folder." : "No files in this folder yet."}</p>}
      <div className="rz-file-list">
        {visible.map((file) => (
          <article key={file.id} className="rz-file-row">
            <button type="button" className="rz-file-open" onClick={() => open(file)}>
              <span className="rz-file-thumb"><FileGlyph file={file} /></span>
              <span className="rz-file-copy">
                <b>{file.name || "Untitled"}</b>
                <small>{file.is_folder ? "Folder" : fileTypeLabel(file.mime_type, false)}</small>
              </span>
            </button>
            {!file.is_folder && (
              <button type="button" className="rz-file-link" onClick={() => onOpen(file)}>
                Open <span aria-hidden="true">↗</span>
                <span className="rz-status-sr">, opens in a new tab</span>
              </button>
            )}
            {team && (
              <span className={file.audience === "team_and_client" || file.audience === "public" ? "rz-file-vis" : "rz-team-only"}>
                {file.audience === "team_and_client" || file.audience === "public" ? "Visible to client" : "Team only"}
              </span>
            )}
            {team && onToggle && (
              <button
                type="button"
                className="rz-phase1-pill quiet"
                onClick={() => onToggle(file, file.audience === "team_and_client" ? "team" : "team_and_client")}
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
