import { describe, expect, it } from "vitest";
import { hasProjectStoryContent } from "./project-story-content";

describe("public project narrative visibility", () => {
  it("omits an undocumented-only section", () => {
    expect(hasProjectStoryContent("Detailed production credits and the project's story have not been documented here yet.")).toBe(false);
  });
  it("omits empty sections", () => {
    expect(hasProjectStoryContent("  \n ")).toBe(false);
  });
  it("keeps real details even alongside a placeholder", () => {
    expect(hasProjectStoryContent("Recorded live in Toronto with Ess B. Production credits have not been documented here yet.")).toBe(true);
  });
  it("omits common placeholder-only variants", () => {
    expect(hasProjectStoryContent("Coming soon.")).toBe(false);
    expect(hasProjectStoryContent("The story is coming soon.")).toBe(false);
  });
});