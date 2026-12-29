import { describe, expect, it } from "vitest";
import { normalizeDocAudience } from "../docsAudience";

describe("normalizeDocAudience", () => {
  it("keeps the four portal audiences", () => {
    expect(normalizeDocAudience("all")).toBe("all");
    expect(normalizeDocAudience("department")).toBe("department");
    expect(normalizeDocAudience("user")).toBe("user");
    expect(normalizeDocAudience("admin")).toBe("admin");
  });

  it("puts a blank or unknown audience on the team shelf", () => {
    // Production linked docs can miss the audience field. They should still appear.
    expect(normalizeDocAudience(null)).toBe("all");
    expect(normalizeDocAudience("")).toBe("all");
    expect(normalizeDocAudience("team")).toBe("all");
  });
});
