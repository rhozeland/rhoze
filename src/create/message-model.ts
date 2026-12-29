// Chat grouping and attachment labels. The thread stays readable without inventing senders.

export type ChatRow = {
  id: string;
  body: string;
  mine: boolean;
  created_at: string;
  read_at?: string | null;
  attachment_path?: string | null;
  attachment_url?: string | null;
  name?: string;
};

export function dayLabel(iso: string, now = new Date()) {
  const day = new Date(iso);
  if (Number.isNaN(day.getTime())) return "";
  const today = new Date(now); today.setHours(0, 0, 0, 0);
  const that = new Date(day); that.setHours(0, 0, 0, 0);
  const diff = Math.round((today.getTime() - that.getTime()) / 86400000);
  if (diff === 0) return "Today";
  if (diff === 1) return "Yesterday";
  return day.toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" });
}

export function timeLabel(iso: string) {
  const day = new Date(iso);
  if (Number.isNaN(day.getTime())) return "";
  return day.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}

/** Insert a day chip whenever the calendar day changes. */
export function groupMessages(rows: ChatRow[], now = new Date()) {
  const out: ({ kind: "day"; id: string; label: string } | { kind: "msg"; row: ChatRow })[] = [];
  let last = "";
  for (const row of rows) {
    const label = dayLabel(row.created_at, now);
    if (label && label !== last) {
      out.push({ kind: "day", id: `day-${label}-${row.id}`, label });
      last = label;
    }
    out.push({ kind: "msg", row });
  }
  return out;
}

export function attachmentKind(path: string | null | undefined) {
  const name = String(path || "").toLowerCase();
  if (/\.(png|jpe?g|webp|gif)$/.test(name)) return "image";
  if (/\.(mp4|webm|mov)$/.test(name)) return "video";
  if (name) return "file";
  return "";
}

export function canPostMessage(opts: { signedIn: boolean; reader: boolean; body: string; hasFile: boolean }) {
  if (!opts.signedIn || !opts.reader) return false;
  return Boolean(opts.body.trim() || opts.hasFile);
}

export function shareLinkBody(kind: "board" | "deliverable", title: string) {
  const label = title.trim() || (kind === "board" ? "Board" : "Deliverable");
  return kind === "board" ? `Board: ${label}` : `Deliverable: ${label}`;
}
