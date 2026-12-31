import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import ProfileSections from "./ProfileSections";

afterEach(cleanup);

describe("profile tabs", () => {
  it("opens on Projects even when Rewards or Suggested creators mount first", async () => {
    const { rerender } = render(
      <ProfileSections>
        <section className="rz-pf-sec"><h2>Rewards balance</h2><p>12</p></section>
        <section className="rz-pf-sec"><h2>Suggested creators</h2><p>Preview</p></section>
      </ProfileSections>,
    );
    rerender(
      <ProfileSections>
        <section className="rz-pf-sec"><h2>Projects</h2><p>Night Drive</p></section>
        <section className="rz-pf-sec"><h2>Rewards balance</h2><p>12</p></section>
        <section className="rz-pf-sec"><h2>Suggested creators</h2><p>Preview</p></section>
      </ProfileSections>,
    );
    const projects = await screen.findByRole("button", { name: /Projects/ });
    expect(projects).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: /Suggested creators/ })).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByText("Night Drive").closest("section")).not.toHaveAttribute("hidden");
  });
});
