import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("signed-in profile load guards", () => {
  it("makes shared.js wait for a fresh session before user_roles or creator_directory", () => {
    const src = readFileSync("public/shared.js", "utf8");
    expect(src).toContain("window.rzAuthReady");
    expect(src).toContain("tokenFresh");
    const readyAt = src.indexOf("window.rzAuthReady().then");
    const rolesAt = src.indexOf("user_roles?select=role");
    const dirAt = src.indexOf("creator_directory?select=photo_url,display_name");
    expect(readyAt).toBeGreaterThan(-1);
    expect(rolesAt).toBeGreaterThan(readyAt);
    expect(dirAt).toBeGreaterThan(readyAt);
  });

  it("holds Supabase data calls until auth is ready, but lets token refresh through", () => {
    const src = readFileSync("src/integrations/supabase/client.ts", "utf8");
    expect(src).toContain("waitForAuthReady");
    expect(src).toContain('/auth/v1/');
    expect(src).toContain("gatedFetch");
  });

  it("skips and swallows view-transition aborts on app routes", () => {
    const src = readFileSync("public/rz-fx.js", "utf8");
    expect(src).toContain("skipTransition");
    expect(src).toContain("pagereveal");
    expect(src).toContain("pageswap");
    expect(src).toContain("finished.catch");
  });

  it("keeps the phone settings button off the profile name", () => {
    const css = readFileSync("src/create/profile-alive.css", "utf8");
    expect(css).toMatch(/max-width:560px[\s\S]*padding-right:2\.7rem/);
    expect(css).toContain(".rz-profile-glass .rz-profile-controls .rz-settings{width:auto");
    const board = readFileSync("src/create/liquid-board.css", "utf8");
    expect(board).toContain(".rz-lab .rz-settings");
    expect(board).not.toMatch(/^\.rz-settings \{/m);
  });

  it("opens /me with a client-side route instead of a full-page redirect", () => {
    const src = readFileSync("src/create/ProfilePages.tsx", "utf8");
    expect(src).toContain("history.replaceState");
    expect(src).not.toContain("location.replace(`/${p.kind}/${p.slug}");
  });
});
