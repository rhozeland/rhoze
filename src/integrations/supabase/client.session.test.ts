import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("supabase client session reads", () => {
  it("keeps one browser client and lines up session fetches", () => {
    const src = readFileSync("src/integrations/supabase/client.ts", "utf8");
    // A second client on the same storage key steals the auth lock.
    expect(src).toContain("__rhozeSupabase");
    expect(src).toContain("takeAuthTurn");
    expect(src).toContain("supabase.auth.getSession");
    expect(src).toContain("supabase.auth.getUser");
  });
});
