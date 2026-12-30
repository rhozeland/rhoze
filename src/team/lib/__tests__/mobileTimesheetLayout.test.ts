import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const portalCss = readFileSync(resolve(__dirname, "../../components/team-portal.css"), "utf8");
const shellCss = readFileSync(resolve(__dirname, "../../components/portal-shell.css"), "utf8");
const layout = readFileSync(resolve(__dirname, "../../components/TeamLayout.tsx"), "utf8");

describe("phone timesheet layout", () => {
  it("keeps timesheet actions in the page instead of a fixed bar", () => {
    // The old phone rule pinned Print / Download / Submit to the bottom, under the site tab bar.
    expect(portalCss).toMatch(/\.timesheet-actions\s*\{[^}]*position:\s*static\s*!important/);
    expect(portalCss).not.toMatch(/\.timesheet-actions\s*\{[^}]*position:\s*fixed/);
    expect(portalCss).not.toMatch(/\.timesheet-actions button\s*\{\s*flex:\s*1 1 100%/);
  });

  it("pads the portal pane above the tab bar and safe area", () => {
    expect(portalCss).toMatch(/\.team-layout \.team-content\s*\{[^}]*padding-bottom:\s*calc\(4\.75rem \+ env\(safe-area-inset-bottom/);
  });

  it("gives the mobile Team bar a separate title and bell", () => {
    expect(layout).toContain("team-mobile-bar");
    expect(layout).toContain("team-mobile-title");
    expect(layout).toContain("team-mobile-actions");
    expect(shellCss).toMatch(/\.portal-shell \.team-mobile-bar\s*\{[^}]*min-height:\s*3\.5rem/);
  });
});
