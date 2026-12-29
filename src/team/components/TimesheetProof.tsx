// Proof for one work block: a link, a Drive file, or a private upload with a preview.
import { useRef, useState } from "react";
import { ExternalLink, Paperclip, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import EmbedPreview, { toEmbedUrl } from "./EmbedPreview";
import DocPreview from "./DocPreview";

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
  onUpload,
  onRemoveFile,
}: {
  proofUrl: string;
  driveUrl: string;
  files: ProofFile[];
  locked: boolean;
  onProofUrl: (value: string) => void;
  onDriveUrl: (value: string) => void;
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
        />
        <Input
          disabled={locked}
          value={driveUrl}
          placeholder="Drive file link"
          onChange={(e) => onDriveUrl(e.target.value)}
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
        <ul className="space-y-2">
          {files.map((file) => (
            <li key={file.id} className="rounded-md border border-border p-2">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="truncate">{file.file_name}</span>
                {!locked && onRemoveFile && (
                  <button type="button" className="text-muted-foreground hover:text-destructive" onClick={() => onRemoveFile(file)} aria-label={`Remove ${file.file_name}`}>
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
              {file.preview_url && (file.mime || "").startsWith("image/") && (
                <img src={file.preview_url} alt="" className="mt-2 max-h-40 w-full rounded object-cover" />
              )}
              {file.preview_url && file.mime === "application/pdf" && (
                <div className="mt-2"><DocPreview url={file.preview_url} mime={file.mime} fileName={file.file_name} compact /></div>
              )}
            </li>
          ))}
        </ul>
      )}
      {embed && (
        <div className="overflow-hidden rounded-md border border-border">
          <EmbedPreview url={previewTarget} />
        </div>
      )}
    </div>
  );
}
