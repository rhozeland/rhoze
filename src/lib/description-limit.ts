/**
 * The one limit for a project's description (releases.answers.description).
 * The database holds the same number in releases_description_max_length, and
 * supabase/functions/release-brief/sentences.ts keeps a copy for generated text.
 */
export const DESCRIPTION_MAX = 2000;

/** Counted like the database counts, so an emoji is one character. Ends are trimmed because saves trim them. */
export const descriptionLength = (text: string) => Array.from(text.trim()).length;

export const descriptionCount = (text: string) =>
  `${descriptionLength(text).toLocaleString("en-US")}/${DESCRIPTION_MAX.toLocaleString("en-US")}`;

/** Empty when the text fits. Entered text is never shortened for the person; they get this message instead. */
export function descriptionError(text: string) {
  const length = descriptionLength(text);
  if (length <= DESCRIPTION_MAX) return "";
  return `Your description is ${length.toLocaleString("en-US")} characters. Shorten it to ${DESCRIPTION_MAX.toLocaleString("en-US")} or fewer to save. Your text is still here.`;
}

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
