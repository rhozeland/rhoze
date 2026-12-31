import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("release page board CSS leaks", () => {
  it("keeps board dialog and status rules inside the lab", () => {
    const board = readFileSync("src/create/liquid-board.css", "utf8");
    // Unscoped .rz-status pinned Funded over the public heading. Unscoped .rz-modal shrank the overlay.
    expect(board).toContain(".rz-lab .rz-status");
    expect(board).not.toMatch(/^\.rz-status \{/m);
    expect(board).toContain(".rz-lab .rz-modal");
    expect(board).not.toMatch(/^\.rz-modal \{/m);
    expect(board).not.toMatch(/^\.rz-panel, \.rz-modal \{/m);
  });

  it("paints the distribution overlay as its own full-viewport layer", () => {
    const css = readFileSync("src/create/distribution.css", "utf8");
    expect(css).toContain(".rz-dist-modal{position:fixed;inset:0;width:100%;height:100%");
    expect(css).toContain("@media(max-width:640px)");
    const page = readFileSync("src/create/SendToDistribution.tsx", "utf8");
    expect(page).toContain('className="rz-dist-modal"');
    expect(page).not.toContain("rz-modal rz-dist-modal");
    expect(page).not.toMatch(/fungible/i);
  });
});
