import { describe, expect, it } from "vitest";
import { DESCRIPTION_MAX, completeSentences, descriptionCount, descriptionError } from "./description-limit";
import { completeSentences as serverSentences, DESCRIPTION_MAX as SERVER_MAX } from "../../supabase/functions/release-brief/sentences";
import { DESCRIPTION_SEED_MAX } from "../../supabase/functions/_shared/project-description";
import { validateIdeaQuestion } from "@/create/project-flow";
import { EMPTY, stepErrors } from "@/start/create-project-flow";

const fits = "a".repeat(4000);
const over = "a".repeat(4001);

describe("project description limit", () => {
  it("allows up to 4,000 characters", () => {
    expect(DESCRIPTION_MAX).toBe(4000);
    expect(SERVER_MAX).toBe(4000);
    expect(descriptionCount(fits)).toBe("4,000/4,000");
    expect(descriptionError(fits)).toBe("");
    expect(validateIdeaQuestion("description", fits)).toBe("");
    expect(stepErrors("idea", { ...EMPTY, title: "Night Drive", making: fits })).toEqual({});
  });
  it("stops a longer description with a clear message in both project forms", () => {
    expect(descriptionError(over)).toContain("4,001 characters");
    expect(validateIdeaQuestion("description", over)).toContain("4,000 or fewer");
    expect(stepErrors("idea", { ...EMPTY, title: "Night Drive", making: over }).making).toContain("4,000 or fewer");
  });
  it("accepts the combined making and description seed", () => {
    const seed = `${"m".repeat(4000)}

${"d".repeat(4000)}`;
    expect(seed.length).toBe(8002);
    expect(DESCRIPTION_SEED_MAX).toBe(8002);
    expect(DESCRIPTION_SEED_MAX).toBeGreaterThanOrEqual(8000);
  });
  it("never cuts generated text in the middle of a sentence", () => {
    const sentence = "We are making a warm campaign for Toronto. ";
    const long = sentence.repeat(120) + "This last one never finishes";
    for (const trim of [completeSentences, serverSentences]) {
      const result = trim(long);
      expect(result.length).toBeLessThanOrEqual(4000);
      expect(result.endsWith("Toronto.")).toBe(true);
      expect(trim(over)).toBe("");
    }
  });
});
