import { describe, expect, it } from "vitest";
import { hideTestCreators, isTestPublicProfile, PUBLIC_CREATOR_NOT_ILIKE, PUBLIC_CREATOR_REST_FILTER } from "./public-creators";

describe("public creator listing filter", () => {
  it("hides test, QA, preview and sample accounts, including Profile Fix Preview", () => {
    expect(isTestPublicProfile("Profile Fix Preview", "profile-fix-preview-67ff6e")).toBe(true);
    expect(isTestPublicProfile("Maya Ellis (sample)", "maya-ellis-sample-b46a20")).toBe(true);
    expect(isTestPublicProfile("QA Preview", "qa-preview")).toBe(true);
    expect(isTestPublicProfile("Test Account", "test-account")).toBe(true);
    expect(isTestPublicProfile("brandybelt@gmail.com", "brandybelt-gmail-com-bf3be7")).toBe(true);
  });

  it("keeps real creator names that only contain those letters inside another word", () => {
    expect(isTestPublicProfile("Contest Winner", "contest-winner")).toBe(false);
    expect(isTestPublicProfile("Cozal", "cozal")).toBe(false);
    expect(isTestPublicProfile("Melissa Cortese", "melissa-cortese-1255cf")).toBe(false);
  });

  it("applies the same patterns at the query level", () => {
    const calls: string[] = [];
    const query = {
      not(column: string, operator: string, value: string) {
        calls.push(`${column}:${operator}:${value}`);
        return query;
      },
    };
    hideTestCreators(query);
    expect(calls).toHaveLength(PUBLIC_CREATOR_NOT_ILIKE.length);
    expect(calls[0]).toBe("display_name:ilike:%preview%");
    expect(PUBLIC_CREATOR_REST_FILTER).toContain("display_name=not.ilike.%25preview%25");
    expect(PUBLIC_CREATOR_REST_FILTER).toContain("slug=not.ilike.%25sample%25");
  });
});
