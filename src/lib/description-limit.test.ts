import { describe, expect, it } from "vitest";
import { DESCRIPTION_MAX, completeSentences, descriptionError } from "./description-limit";
import { completeSentences as serverSentences, DESCRIPTION_MAX as SERVER_MAX } from "../../supabase/functions/release-brief/sentences";
import { validateIdeaQuestion } from "@/create/project-flow";
import { EMPTY, stepErrors } from "@/start/create-project-flow";

const fits = "a".repeat(2000);
const over = "a".repeat(2001);

describe("project description limit", () => {
  it("allows up to 2,000 characters", () => {
    expect(DESCRIPTION_MAX).toBe(2000);
    expect(SERVER_MAX).toBe(2000);
    expect(descriptionError(fits)).toBe("");
    expect(validateIdeaQuestion("description", fits)).toBe("");
    expect(stepErrors("idea", { ...EMPTY, title: "Night Drive", making: fits })).toEqual({});
  });
  it("stops a longer description with a clear message in both project forms", () => {
    expect(descriptionError(over)).toContain("2,001 characters");
    expect(validateIdeaQuestion("description", over)).toContain("2,000 or fewer");
    expect(stepErrors("idea", { ...EMPTY, title: "Night Drive", making: over }).making).toContain("2,000 or fewer");
  });
  it("never cuts generated text in the middle of a sentence", () => {
    const sentence = "We are making a warm campaign for Toronto. ";
    const long = sentence.repeat(60) + "This last one never finishes";
    for (const trim of [completeSentences, serverSentences]) {
      const result = trim(long);
      expect(result.length).toBeLessThanOrEqual(2000);
      expect(result.endsWith("Toronto.")).toBe(true);
      expect(trim(over)).toBe("");
    }
  });
});
