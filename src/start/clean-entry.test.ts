import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("clean Start and Shop entries", () => {
  const home = readFileSync("index.html", "utf8");
  const vite = readFileSync("vite.config.ts", "utf8");
  const redirects = readFileSync("public/_redirects", "utf8");

  it("sends /start and /shop to their own pages before the homepage can paint", () => {
    const redirectAt = home.indexOf('location.replace("/start.html"');
    const homeBodyAt = home.indexOf("<body");
    expect(redirectAt).toBeGreaterThan(-1);
    expect(home.indexOf('location.replace("/shop.html"')).toBeGreaterThan(-1);
    expect(redirectAt).toBeLessThan(homeBodyAt);
    expect(home).toContain('path.indexOf("/start/") === 0');
    expect(home).toContain('"#" + tail');
  });

  it("keeps the brief-sent step on the Start entry", () => {
    expect(home).toContain('path.slice(7)');
    const intake = readFileSync("src/start/StartIntake.tsx", "utf8");
    expect(intake).toContain('location.hash.includes("brief-sent")');
  });

  it("rewrites the clean addresses in dev and on hosts that read _redirects", () => {
    expect(vite).toContain('req.url = "/start.html" + query');
    expect(vite).toContain('req.url = "/shop.html" + query');
    expect(redirects).toContain("/start /start.html 200");
    expect(redirects).toContain("/start/* /start.html 200");
    expect(redirects).toContain("/shop /shop.html 200");
  });

  it("keeps the homepage header stylesheet off the other homepage-shell routes", () => {
    const home = readFileSync("index.html", "utf8");
    expect(home).toContain("var homePath = location.pathname === '/' || location.pathname === '/index.html'");
    expect(home).toContain("if (homePath && !document.documentElement.classList.contains('rz-cinema')");
  });
});
