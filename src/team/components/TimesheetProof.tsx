// Proof for one work block: a link, a Drive file, or a private upload with a preview.
import { useRef, useState } from "react";
import { ExternalLink, Paperclip, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toEmbedUrl } from "./EmbedPreview";

export type ProofFile = {
  id: string;
  file_name: string;
  mime?: string | null;
  preview_url?: string | null;
  storage_path?: string;
};

export default function TimesheetProof({
  proofUrl,
  driveUrl,
  files,
  locked,
  onProofUrl,
  onDriveUrl,
  onBlur,
  onUpload,
  onRemoveFile,
}: {
  proofUrl: string;
  driveUrl: string;
  files: ProofFile[];
  locked: boolean;
  onProofUrl: (value: string) => void;
  onDriveUrl: (value: string) => void;
  onBlur?: () => void;
  onUpload?: (file: File) => Promise<void>;
  onRemoveFile?: (file: ProofFile) => Promise<void>;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const previewTarget = driveUrl || proofUrl;
  const embed = previewTarget ? toEmbedUrl(previewTarget) : null;

  return (
    <div className="space-y-2">
      <div className="grid gap-2 sm:grid-cols-2">
        <Input
          disabled={locked}
          value={proofUrl}
          placeholder="Link to the work"
          onChange={(e) => onProofUrl(e.target.value)}
          onBlur={onBlur}
        />
        <Input
          disabled={locked}
          value={driveUrl}
          placeholder="Drive file link"
          onChange={(e) => onDriveUrl(e.target.value)}
          onBlur={onBlur}
        />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {!locked && onUpload && (
          <>
            <input
              ref={inputRef}
              type="file"
              className="hidden"
              accept="image/*,application/pdf,video/mp4,text/plain"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                setBusy(true);
                try { await onUpload(file); } finally { setBusy(false); e.target.value = ""; }
              }}
            />
            <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => inputRef.current?.click()}>
              <Paperclip size={14} /> {busy ? "Uploading…" : "Upload proof"}
            </Button>
          </>
        )}
        {previewTarget && (
          <a href={previewTarget} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs underline">
            Open link <ExternalLink size={12} />
          </a>
        )}
      </div>
      {files.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {files.map((file) => (
            <li key={file.id} className="flex items-center gap-2 rounded-md border border-border p-1.5">
              {file.preview_url && (file.mime || "").startsWith("image/") ? (
                <img src={file.preview_url} alt="" className="h-12 w-12 rounded object-cover" />
              ) : (
                <span className="grid h-12 w-12 place-items-center rounded bg-muted text-[10px]">File</span>
              )}
              <span className="max-w-[8rem] truncate text-xs">{file.file_name}</span>
              {!locked && onRemoveFile && (
                <button type="button" className="grid h-11 w-11 place-items-center text-muted-foreground hover:text-destructive" onClick={() => onRemoveFile(file)} aria-label={`Remove ${file.file_name}`}>
                  <Trash2 size={14} />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {/* A link stays a small chip. The full embed is too large for a work block. */}
      {embed && previewTarget && (
        <a href={previewTarget} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center text-xs underline">Open proof link</a>
      )}
    </div>
  );
}
