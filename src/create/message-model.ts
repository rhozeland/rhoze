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

export type ChatGroup =
  | { kind: "day"; id: string; label: string }
  | { kind: "cluster"; id: string; mine: boolean; name: string; rows: ChatRow[] };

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

/** Day chips, then runs of messages from the same person. */
export function groupMessages(rows: ChatRow[], now = new Date()): ChatGroup[] {
  const out: ChatGroup[] = [];
  let lastDay = "";
  let cluster: Extract<ChatGroup, { kind: "cluster" }> | null = null;
  for (const row of rows) {
    const label = dayLabel(row.created_at, now);
    if (label && label !== lastDay) {
      out.push({ kind: "day", id: `day-${label}-${row.id}`, label });
      lastDay = label;
      cluster = null;
    }
    if (cluster && cluster.mine === row.mine) {
      cluster.rows.push(row);
      continue;
    }
    cluster = {
      kind: "cluster",
      id: `cluster-${row.id}`,
      mine: row.mine,
      name: row.name || (row.mine ? "You" : "Rhozeland"),
      rows: [row],
    };
    out.push(cluster);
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

export function shareLinkBody(kind: "board" | "deliverable", title: string, href: string) {
  const label = title.trim() || (kind === "board" ? "Board" : "Deliverable");
  const head = kind === "board" ? `Board: ${label}` : `Deliverable: ${label}`;
  return `${head}\n${href}`;
}

/** A shared board or deliverable message carries a workspace path on the second line. */
export function parseShare(body: string) {
  const [head, href] = String(body || "").split("\n");
  if (!href || !href.startsWith("/workspace/")) return null;
  if (head.startsWith("Board: ")) return { kind: "board" as const, label: head.slice(7), href };
  if (head.startsWith("Deliverable: ")) return { kind: "deliverable" as const, label: head.slice(13), href };
  return null;
}
