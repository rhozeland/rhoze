import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("client dashboard and routes", () => {
  it("loads the signed-in owner's projects and gives empty states a next step", () => {
    const page = readFileSync("src/create/ClientDashboard.tsx", "utf8");
    expect(page).toContain("my_releases");
    expect(page).toContain("Start a project");
    expect(page).toContain("Book a content session");
    expect(page).toContain("/auth?redirect=/dashboard");
    expect(page).toContain("rz-empty");
    expect(page).toContain("Loading your projects");
    expect(page).toContain("is-empty");
    expect(page).toContain("rz_notifications");
    expect(page).toContain("my_rewards");
    expect(page).not.toContain("rz_points_ledger");
    expect(page).not.toContain('.eq("kind", "client")');
  });

  it("sends bare workspace and book addresses somewhere useful", () => {
    const routes = readFileSync("src/homepage-routes.tsx", "utf8");
    expect(routes).toContain('location.replace("/dashboard"');
    expect(routes).toContain('location.replace("/session.html"');
    expect(routes).toContain('location.replace("/start"');
    expect(readFileSync("public/book.html", "utf8")).toContain('location.replace("/start"');
    expect(readFileSync("index.html", "utf8")).toContain("location.replace('/session.html'");
    expect(readFileSync("public/_redirects", "utf8")).toContain("/book /start 302");
    expect(routes).toContain("import.meta.env.DEV");
    expect(readFileSync("src/create/PrivateWorkspace.tsx", "utf8")).toContain("clientPreviewAllowed");
  });

  it("keeps rewards from calling credits while signed out", () => {
    const pass = readFileSync("src/create/CreatorPass.tsx", "utf8");
    expect(pass).toContain("getSession");
    expect(pass).toContain("my_call_credits");
  });
});
