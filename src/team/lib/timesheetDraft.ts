// Local timesheet edits carry a sequence number. A save may clear the dirty
// flag only when it is the save for the newest edit, so a slow earlier save
// cannot put old text back over newer typing.
import { useEffect, useRef } from "react";

export type DraftClock = {
  seq: number;
  savedSeq: number;
};

export function createDraftClock(): DraftClock {
  return { seq: 0, savedSeq: 0 };
}

/** Call this on every local keystroke or picker change. */
export function noteLocalEdit(clock: DraftClock): number {
  clock.seq += 1;
  return clock.seq;
}

/** The sequence this save is carrying. Newer typing raises seq above it. */
export function beginSave(clock: DraftClock): number {
  return clock.seq;
}

/**
 * Mark a save finished. Returns true only when that save still matches the
 * latest local edit, which is the only time the dirty flag may clear.
 */
export function finishSave(clock: DraftClock, seq: number): boolean {
  if (seq !== clock.seq) return false;
  clock.savedSeq = seq;
  return true;
}

/** Server rows are safe to show only when no newer local edit is waiting. */
export function shouldAcceptServer(clock: DraftClock): boolean {
  return clock.seq === clock.savedSeq;
}

/** Send a pending draft when the block leaves the page, the tab hides, or the page closes. */
export function useFlushOnLeave(flush: () => void) {
  const flushRef = useRef(flush);
  flushRef.current = flush;
  useEffect(() => {
    const run = () => flushRef.current();
    const onHide = () => {
      if (document.visibilityState === "hidden") run();
    };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", run);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", run);
      run();
    };
  }, []);
}
