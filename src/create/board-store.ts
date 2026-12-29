// Board persistence rules. A reader of the project may edit. Anyone else may not.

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
  return Boolean(value) && !value.startsWith("blob:") && !value.startsWith("http") && !value.startsWith("data:");
}
