// completeSentences mirrors src/lib/description-limit.ts; the limit comes from the backend copy.
import { DESCRIPTION_MAX } from "../_shared/project-description.ts";
export { DESCRIPTION_MAX };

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
