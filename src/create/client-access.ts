// Client workspace rules. Owners see their own /start projects. Clients never pick a Drive folder.

export type ClientProjectRow = {
  id: string;
  title?: string | null;
  client_status?: string | null;
  cover_url?: string | null;
  kind?: string | null;
  status?: string | null;
  answers?: { flow?: string | null } | null;
};

/** A submitted client brief, including older /start rows stored as creator drafts. */
export function isClientProject(row: ClientProjectRow) {
  if (row.status === "archived") return false;
  if (row.kind === "client") return true;
  if (row.answers?.flow === "designlab") return true;
  return row.client_status === "pending_approval";
}

/** Invoice kinds that mean the full project price, paid up front. */
export function isUpfrontKind(kind: string | null | undefined) {
  return kind === "full_upfront" || kind === "deposit" || kind === "balance";
}

export function invoiceLabel(kind: string | null | undefined) {
  if (isUpfrontKind(kind)) return "Full payment";
  if (kind === "change_order") return "Change order";
  if (kind === "milestone") return "Milestone";
  return "Invoice";
}

/** Short line under the invoice title. Change orders are extra work, not the full price. */
export function invoiceCopy(kind: string | null | undefined) {
  if (isUpfrontKind(kind)) return "The full project price, paid up front in CAD";
  if (kind === "change_order") return "Extra work, billed in CAD";
  return "Billed in CAD";
}

export function fileTypeLabel(mime: string | null | undefined, isFolder?: boolean | null) {
  if (isFolder) return "Folder";
  const type = String(mime || "");
  if (type.startsWith("video/")) return "Video";
  if (type.startsWith("image/")) return "Image";
  if (type.includes("pdf")) return "PDF";
  if (type.includes("document") || type.includes("word")) return "Doc";
  // A generic document mark, never a tile that only says File.
  return "Document";
}

/** Images and video can show a real still. Other types use a drawn icon. */
export function fileShowsThumb(mime: string | null | undefined, thumb?: string | null) {
  const type = String(mime || "");
  return Boolean(thumb) && (type.startsWith("image/") || type.startsWith("video/"));
}

/** Compact type mark for a file row. Three letters read faster than a single initial. */
export function fileMark(kind: string | null | undefined) {
  if (kind === "reference") return "Ref";
  if (kind === "deliverable") return "Cut";
  if (kind === "drive") return "Drive";
  return "File";
}

export function formatCad(cents: number) {
  // CAD first, so a client never reads a bare dollar sign as another currency.
  const dollars = cents / 100;
  const whole = Number.isInteger(dollars);
  return `CAD ${dollars.toLocaleString("en-CA", { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 })}`;
}

/** Drive calls from the browser may name a project. They may never name a folder or file. */
export function driveRequest(releaseId: string, action: "list" | "open" | "upload" | "share" | "revoke", extra: Record<string, unknown> = {}) {
  // parent_id is a stored folder row on this project, never a raw Drive folder the client typed.
  const { folderId: _folder, folder_id: _folder2, fileId: _file, file_id: _file2, ...safe } = extra;
  return { release_id: releaseId, action, ...safe };
}

/** Who may ask Square to publish an invoice. */
export function canCreateInvoice(opts: { team: boolean; owner: boolean; proposalAccepted: boolean }) {
  if (opts.team) return true;
  return opts.owner && opts.proposalAccepted;
}

/** Reuse an open invoice instead of minting a second Square invoice. */
export function existingInvoiceAction(row: { square_invoice_id?: string | null; public_url?: string | null; status?: string | null } | null) {
  if (!row) return "create" as const;
  if (row.status === "paid") return "paid" as const;
  if (row.square_invoice_id && row.public_url) return "reuse" as const;
  return "publish" as const;
}
