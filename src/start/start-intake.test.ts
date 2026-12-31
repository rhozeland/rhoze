// The old one-question brief was replaced by the cohort Create Project flow.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CATEGORIES, HIRE_BUTTON, stepsFor, EMPTY } from "./create-project-flow";

describe("start intake", () => {
  it("is the cohort flow, without extra category chips", () => {
    expect(CATEGORIES).not.toContain("Events");
    expect(CATEGORIES).not.toContain("Content / social");
    expect(HIRE_BUTTON).toBe("Send brief to Rhozeland");
  });

  it("opens on the idea, without the starting-point screen", () => {
    const page = readFileSync("src/start/StartIntake.tsx", "utf8");
    expect(stepsFor(EMPTY)[0]).toBe("idea");
    expect(page).not.toContain("What would you like to do?");
    expect(page).toContain("Tell us what you're making");
    expect(page).not.toContain("rz-start-reel");
    expect(page).not.toContain("rz-start-dark");
    expect(page).not.toContain("is-soft");
    expect(page).not.toContain("AuthModal");
    expect(page).toContain("/auth?redirect=");
    expect(page).toContain("Submit");
  });

  it("keeps Start on the shared light mesh, without a black canvas", () => {
    const css = readFileSync("src/start/start-intake.css", "utf8");
    const html = readFileSync("start.html", "utf8");
    expect(css).not.toContain("background: #000");
    // Dark chips and Refine with AI must not keep the light-mode ink colour.
    expect(css).toContain("html.dark .rz-start-chips button");
    expect(css).toContain("html.dark .rz-start-skip");
    expect(css).not.toContain("rz-start-reel");
    expect(html).not.toContain("background:#000");
    expect(html).toContain("/rz-fx.js");
    expect(readFileSync("src/start/StartIntake.tsx", "utf8")).toContain("window.scrollTo(0, 0)");
    expect(readFileSync("public/rz-fx.js", "utf8")).not.toContain("path === '/shop'");
    expect(readFileSync("shop.html", "utf8")).toContain("/rz-fx.js");
    expect(readFileSync("src/auth/sign-in.css", "utf8")).toContain(".rz-signin-collage { display: none; }");
  });
});
