import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import PlayPage from "./PlayPage";
import { DESKTOP_HINT, playHint, playSrc, PLAY_ORIGIN, TOUCH_HINT } from "./play-url";

afterEach(() => cleanup());

describe("play url", () => {
  it("loads the hall by default and the city flyover only when asked", () => {
    expect(playSrc(false)).toBe(PLAY_ORIGIN);
    expect(playSrc(true)).toBe(`${PLAY_ORIGIN}?intro=1`);
  });

  it("names the controls for the device in hand", () => {
    expect(playHint(false)).toBe(DESKTOP_HINT);
    expect(playHint(true)).toBe(TOUCH_HINT);
    expect(DESKTOP_HINT).toBe("WASD to walk. Drag to look. Click people to talk.");
    expect(TOUCH_HINT).toBe("Drag the joystick to walk. Swipe to look. Tap people to talk.");
  });
});

describe("Play page", () => {
  it("keeps the game unloaded until the visitor taps", () => {
    render(<PlayPage />);
    expect(screen.getByRole("heading", { name: "Walk the house" })).toBeTruthy();
    expect(screen.getByText("Step inside and look around.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Fly in from the city" })).toBeNull();
    expect(screen.getByRole("link", { name: "Back to site" })).toBeTruthy();
    expect(document.querySelector("header.site-nav")).toBeNull();
    expect(document.querySelector("iframe")).toBeNull();
  });

  it("opens the hall on Enter, with no city fly-in button", () => {
    render(<PlayPage />);
    fireEvent.click(screen.getByRole("button", { name: "Enter" }));
    const hall = document.querySelector("iframe");
    expect(hall?.getAttribute("src")).toBe(PLAY_ORIGIN);
    expect(hall?.getAttribute("title")).toBe("Rhozeland space");
    expect(hall?.getAttribute("allow")).toBe("fullscreen; autoplay; xr-spatial-tracking; gyroscope; accelerometer");
    expect(screen.queryByRole("button", { name: "Fly in from the city" })).toBeNull();
  });
});

describe("Play entry and public files", () => {
  it("keeps /play live and puts Play in the menu and footer, not on the homepage", () => {
    const play = readFileSync("play.html", "utf8");
    const home = readFileSync("index.html", "utf8");
    const sitemap = readFileSync("public/sitemap.xml", "utf8");
    const vite = readFileSync("vite.config.ts", "utf8");
    const redirects = readFileSync("public/_redirects", "utf8");
    const shared = readFileSync("public/shared.js", "utf8");
    expect(play).toContain("Walk the house | Rhozeland");
    expect(play).toContain('property="og:title"');
    expect(play).toContain("https://www.rhozeland.com/play/og.jpg");
    expect(play).not.toMatch(/studio/i);
    expect(play).not.toContain("—");
    expect(sitemap).toContain("https://www.rhozeland.com/play");
    expect(vite).toContain('req.url = "/play.html" + query');
    expect(redirects).toContain("/play /play.html 200");
    // Old Create addresses land on Start a project. Draft links stay on create.html.
    expect(redirects).toContain("/create /start 302");
    expect(readFileSync("create.html", "utf8")).toContain('if (!new URLSearchParams(location.search).get("draft")) location.replace("/start");');
    // The cube card is gone. The close panel now meets the footer with no empty slot.
    expect(home).not.toContain('id="play-entry-root"');
    expect(home).not.toContain('id="play-slot"');
    expect(home).not.toContain("rz-play-entry");
    expect(shared).toContain("['play', 'Play', '/play', false]");
    expect(shared).toContain('<a href="/play">');
    expect(shared).toContain("Play</a>");
    expect(readFileSync("src/components/SiteNav.tsx", "utf8")).toContain('href="/play"');
    expect(readFileSync("src/components/SiteFooter.tsx", "utf8")).toContain('href="/play"');
    expect(readFileSync("src/play/PlayPage.tsx", "utf8")).not.toMatch(/studio/i);
    expect(readFileSync("src/play/PlayPage.tsx", "utf8")).not.toContain("SiteNav");
    expect(readFileSync("src/play/PlayPage.tsx", "utf8")).toContain("https://rhozeland-play.b-cdn.net/media/tour.mp4");
    expect(readFileSync("src/play/PlayPage.tsx", "utf8")).toContain("https://rhozeland-play.b-cdn.net/media/tour-poster.jpg");
    expect(readFileSync("src/play/PlayPage.tsx", "utf8")).toContain("/play/lobby.webp");
    expect(play).toContain("https://rhozeland-play.b-cdn.net/media/tour-poster.jpg");
    expect(readFileSync("src/play/PlayPage.tsx", "utf8")).toContain("Back to site");
    expect(readFileSync("src/play/PlayPage.tsx", "utf8")).not.toContain("Fly in from the city");
    expect(readFileSync("src/play/PlayPage.tsx", "utf8")).toContain("autoPlay");
    expect(readFileSync("src/play/play.css", "utf8")).toContain("safe-area-inset-bottom");
    expect(readFileSync("src/play/PlayPage.tsx", "utf8")).toContain("rz-play-hint-catch");
    expect(play).not.toContain("/play/house.webp");
  });
});
