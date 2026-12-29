// Board persistence rules. A reader of the project may edit. Anyone else may not.

export type MoodCard = {
  id: string;
  kind: "note" | "image" | "link" | "video";
  title: string;
  caption: string;
  url: string;
  x: number;
  y: number;
  w: number;
  h: number;
};

export function canEditBoard(opts: { signedIn: boolean; reader: boolean }) {
  return opts.signedIn && opts.reader;
}

export function boardItemType(kind: string) {
  if (kind === "image" || kind === "video" || kind === "link" || kind === "audio" || kind === "color") return kind;
  return "note";
}

/** Rows that disappeared from the board must be deleted, not left behind. */
export function removedBoardIds(previous: string[], next: string[]) {
  const keep = new Set(next);
  return previous.filter((id) => !keep.has(id));
}

export function isStoredMedia(url: string | null | undefined) {
  const value = String(url || "");
  return Boolean(value) && !value.startsWith("blob:") && !value.startsWith("http") && !value.startsWith("data:") && !value.startsWith("/");
}

/** Place a new card in the next free slot so the first layout does not overlap. */
export function nextBoardSlot(count: number, size = { w: 220, h: 168 }) {
  const col = count % 3;
  const row = Math.floor(count / 3);
  return { x: 24 + col * (size.w + 20), y: 24 + row * (size.h + 20), w: size.w, h: size.h };
}

export function cardsOverlap(a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

/** Sample mood board. Cards sit in a grid, with readable ink type. */
export function demoMoodBoard(): MoodCard[] {
  return [
    { id: "note", kind: "note", title: "Grade", caption: "Keep the grade warm.", url: "", x: 24, y: 24, w: 220, h: 168 },
    { id: "still", kind: "image", title: "Location still", caption: "Opening frame", url: "/images/cozal-holy-water-thumb.webp", x: 264, y: 24, w: 260, h: 168 },
    { id: "link", kind: "link", title: "Reference", caption: "rhozeland.com", url: "https://rhozeland.com", x: 544, y: 24, w: 220, h: 168 },
  ];
}
