/** Empty or placeholder-only narrative sections do not belong on public project pages. */
export function hasProjectStoryContent(text?: string | null): boolean {
  const sentences = (text || "").trim().split(/(?<=[.!?])\s+|\n+/).filter(Boolean);
  return sentences.some(sentence => !/\b(?:not (?:been )?documented(?: here)? yet|(?:details|story|credits|information|content) (?:is|are|has|have) (?:not (?:been )?(?:added|provided|available)|coming soon)|(?:coming soon|to be (?:documented|added)))\b/i.test(sentence));
}