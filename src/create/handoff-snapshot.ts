// Maps a public release onto the Rhoze handoff snapshot.
// The public release page is the source of truth: releases.milestones, answers.roles, and the hero media.

export const HANDOFF_SITE_BASE = "https://rhozeland.com";
const LOOPS = ["rz-vocal-session", "rz-shoot-bts", "rz-studio-night", "rz-brand-shoot"] as const;

export type SnapshotMilestone = {
  title: string;
  deliverable: string;
  due_on: string | null;
  status: string;
  funded_percent: number;
  order: number;
};

export type SnapshotRole = { name: string; count: number };
export type SnapshotMember = { name: string; role: string };
export type SnapshotFile = { id: string; name: string; url?: string; kind: string };
export type SnapshotHero = {
  cover_url: string | null;
  video_url: string | null;
  cover_fallback: boolean;
};

type JsonMilestone = {
  title?: string | null;
  deliverable?: string | null;
  due_on?: string | null;
  due_date?: string | null;
  status?: string | null;
  done?: boolean | null;
};

type PaymentMilestone = {
  title?: string | null;
  position?: number | null;
  status?: string | null;
  due_date?: string | null;
};

type WorkspaceMilestone = {
  title?: string | null;
  deliverable?: string | null;
  due_on?: string | null;
  status?: string | null;
  position?: number | null;
};

const httpsOnly = (value: string | null | undefined) => {
  const raw = String(value || "").trim();
  return /^https:\/\//i.test(raw) ? raw.slice(0, 500) : "";
};

/** Turns a site path or https URL into a link the Rhoze app can fetch. */
export function absoluteMediaUrl(value: string | null | undefined, siteBase = HANDOFF_SITE_BASE) {
  const raw = String(value || "").trim();
  if (/^https:\/\//i.test(raw)) return raw.slice(0, 500);
  if (raw.startsWith("/")) return `${siteBase.replace(/\/+$/, "")}${raw}`.slice(0, 500);
  return "";
}

export function isVideoUrl(url: string) {
  return /\.(mp4|webm|mov)(\?|#|$)/i.test(url);
}

/** Same hash the public release hero uses, so a blank cover still gets that page's clip. */
export function loopFor(key: string) {
  let h = 0;
  for (const c of key) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return LOOPS[h % LOOPS.length];
}

/** Public overview copy: answers.description first, then the older answers.making text. */
export function releaseSummary(answers: { description?: unknown; making?: unknown } | null | undefined) {
  const description = String(answers?.description || "").trim();
  if (description) return description;
  return String(answers?.making || "").trim();
}

function fundedPercent(status: string, done?: boolean | null) {
  if (done) return 100;
  const raw = status.toLowerCase();
  if (/(funded|approved|paid|deliver|complete|done)/.test(raw)) return 100;
  return 0;
}

function milestoneStatus(stored: string | null | undefined, done?: boolean | null) {
  const raw = String(stored || "").trim();
  if (raw) return raw;
  return done ? "delivered" : "planned";
}

function asArray<T>(value: unknown): T[] {
  return Array.isArray(value) ? value as T[] : [];
}

/** Public roadmap first (releases.milestones), then payment rows, then the client workspace table. */
export function mapReleaseMilestones(input: {
  jsonMilestones?: unknown;
  paymentMilestones?: PaymentMilestone[] | null;
  workspaceMilestones?: WorkspaceMilestone[] | null;
}): SnapshotMilestone[] {
  const jsonRows = asArray<JsonMilestone>(input.jsonMilestones);
  const payment = [...(input.paymentMilestones || [])].sort((a, b) => (Number(a.position) || 0) - (Number(b.position) || 0));
  if (jsonRows.length) {
    return jsonRows.map((row, order) => {
      const pay = payment.find((item) => Number(item.position) === order) || payment[order];
      const status = milestoneStatus(pay?.status || row.status, row.done);
      return {
        title: String(row.title || pay?.title || "").slice(0, 180),
        deliverable: String(row.deliverable || "").slice(0, 400),
        due_on: String(row.due_on || row.due_date || pay?.due_date || "") || null,
        status,
        funded_percent: fundedPercent(status, row.done),
        order,
      };
    }).filter((row) => row.title);
  }
  if (payment.length) {
    return payment.map((row, order) => {
      const status = milestoneStatus(row.status, false);
      return {
        title: String(row.title || "").slice(0, 180),
        deliverable: "",
        due_on: row.due_date || null,
        status,
        funded_percent: fundedPercent(status, false),
        order: Number.isFinite(Number(row.position)) ? Number(row.position) : order,
      };
    }).filter((row) => row.title);
  }
  const workspace = [...(input.workspaceMilestones || [])].sort((a, b) => (Number(a.position) || 0) - (Number(b.position) || 0));
  return workspace.map((row, order) => {
    const status = milestoneStatus(row.status, false);
    return {
      title: String(row.title || "").slice(0, 180),
      deliverable: String(row.deliverable || "").slice(0, 400),
      due_on: row.due_on || null,
      status,
      funded_percent: fundedPercent(status, false),
      order: Number.isFinite(Number(row.position)) ? Number(row.position) : order,
    };
  }).filter((row) => row.title);
}

/** Open roles from answers.roles. The app stores the role title as the member name. */
export function mapOpenRoles(roles: unknown): SnapshotRole[] {
  return asArray<{ name?: unknown; role?: unknown; title?: unknown; count?: unknown }>(roles)
    .map((role) => ({
      name: String(role?.name || role?.role || role?.title || "").trim().slice(0, 120),
      count: Math.max(1, Math.trunc(Number(role?.count) || 1)),
    }))
    .filter((role) => role.name);
}

/** Named collaborators. Email stays off the snapshot. Roster supplies the public role when present. */
export function mapTeamMembers(
  members: { id?: string | null; display_name?: string | null }[] | null | undefined,
  roster: unknown,
): SnapshotMember[] {
  const roles = new Map<string, string>();
  for (const entry of asArray<{ key?: unknown; role?: unknown }>(roster)) {
    const key = String(entry?.key || "");
    const role = String(entry?.role || "").trim();
    if (key && role) roles.set(key, role.slice(0, 80));
  }
  return (members || [])
    .map((member) => ({
      name: String(member.display_name || "").trim().slice(0, 120),
      role: roles.get(String(member.id || "")) || "Collaborator",
    }))
    .filter((member) => member.name);
}

function firstMedia(answers: { intro_video?: { url?: unknown } | null; media_links?: unknown; source_url?: unknown } | null | undefined, siteBase: string) {
  const intro = absoluteMediaUrl(String(answers?.intro_video?.url || ""), siteBase);
  const links = [
    ...(Array.isArray(answers?.media_links) ? answers!.media_links as unknown[] : []),
    answers?.source_url,
  ];
  let image = "";
  let video = intro && isVideoUrl(intro) ? intro : "";
  for (const link of links) {
    const url = absoluteMediaUrl(String(link || ""), siteBase);
    if (!url) continue;
    if (!video && isVideoUrl(url)) video = url;
    if (!image && /\.(png|jpe?g|webp|gif|avif)(\?|#|$)/i.test(url)) image = url;
  }
  return { image, video };
}

/** Own cover, coin image, or project video first. Otherwise the public hero loop, marked as a fallback. */
export function pickReleaseHero(input: {
  release_id: string;
  cover_url?: string | null;
  coin_image?: string | null;
  answers?: { intro_video?: { url?: unknown } | null; media_links?: unknown; source_url?: unknown } | null;
  siteBase?: string;
}): SnapshotHero {
  const siteBase = input.siteBase || HANDOFF_SITE_BASE;
  const cover = absoluteMediaUrl(input.cover_url, siteBase) || absoluteMediaUrl(input.coin_image, siteBase);
  const media = firstMedia(input.answers, siteBase);
  if (cover || media.video || media.image) {
    const video = media.video || (cover && isVideoUrl(cover) ? cover : "");
    const image = cover && !isVideoUrl(cover) ? cover : media.image;
    return {
      cover_url: image || video || null,
      video_url: video || null,
      cover_fallback: false,
    };
  }
  // The public page plays this loop when the release has no cover of its own.
  const loop = loopFor(input.release_id);
  return {
    cover_url: `${siteBase.replace(/\/+$/, "")}/media/${loop}-poster.jpg`,
    video_url: `${siteBase.replace(/\/+$/, "")}/media/${loop}.mp4`,
    cover_fallback: true,
  };
}

/** Create-flow uploads live on answers.attachments as public https links. */
export function mapAttachmentFiles(attachments: unknown): SnapshotFile[] {
  return asArray<{ name?: unknown; url?: unknown; kind?: unknown }>(attachments)
    .map((file, index) => {
      const url = httpsOnly(String(file?.url || ""));
      return {
        id: `attachment-${index}`,
        name: String(file?.name || "File").slice(0, 180),
        kind: String(file?.kind || "file").slice(0, 40),
        ...(url ? { url } : {}),
      };
    })
    .filter((file) => file.url);
}
