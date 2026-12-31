// Copy of DESCRIPTION_MAX and completeSentences in src/lib/description-limit.ts: functions cannot import from src/.
export const DESCRIPTION_MAX = 2000;

/** Generated text that runs long keeps only whole sentences. Returns "" when not even one fits. */
export function completeSentences(text: string, max = DESCRIPTION_MAX) {
  const clean = text.trim();
  const chars = Array.from(clean);
  if (chars.length <= max) return clean;
  // One character past the limit shows whether the last stop inside it really ends a sentence.
  const head = chars.slice(0, max + 1).join("");
  let end = 0;
  const stop = /[.!?…]+["'”’)\]]*(?=\s)/g;
  while (stop.exec(head)) end = stop.lastIndex;
  return head.slice(0, end);
}
