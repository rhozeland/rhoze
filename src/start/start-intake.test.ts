// The old one-question brief was replaced by the cohort Create Project flow.
import { describe, expect, it } from "vitest";
import { CATEGORIES, HIRE_BUTTON } from "./create-project-flow";

describe("start intake", () => {
  it("is the cohort flow, without extra category chips", () => {
    expect(CATEGORIES).not.toContain("Events");
    expect(CATEGORIES).not.toContain("Content / social");
    expect(HIRE_BUTTON).toBe("Send brief to Rhozeland");
  });
});
