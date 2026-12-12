import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import SendToDistribution from "./SendToDistribution";

const mocks = vi.hoisted(() => ({ insert: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  auth: { getSession: async () => ({ data: { session: null } }) },
  from: () => ({ insert: mocks.insert }),
} }));

afterEach(() => { cleanup(); vi.restoreAllMocks(); });
const project = { id: "project-id", title: "Just Call Me", creator_name: "Ess B", slug: "just-call-me-ess-b", status: "published", answers: { description: "A Toronto session." } };
async function send() {
  render(<SendToDistribution project={project} isOwner />);
  fireEvent.click(screen.getByRole("button", { name: "Send" }));
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  fireEvent.click(screen.getByRole("button", { name: "Send to RhozeOS" }));
  return screen.findByRole("link", { name: "Open in RhozeOS" });
}

describe("click-only distribution hand-off", () => {
  it("provides a working pitch link even when the insert returns an error", async () => {
    mocks.insert.mockResolvedValue({ error: { message: "Unavailable" } });
    const link = await send();
    expect(new URL(link.getAttribute("href") || "").searchParams.get("p")).toBe("A Toronto session.");
    expect(mocks.insert).toHaveBeenCalledWith(expect.objectContaining({ project_id: "project-id", pitch: "A Toronto session." }));
  });
  it("provides a pitch link even when the request throws", async () => {
    mocks.insert.mockRejectedValue(new Error("Offline"));
    const link = await send();
    expect(new URL(link.getAttribute("href") || "").pathname).toBe("/pitch");
    expect(new URL(link.getAttribute("href") || "").searchParams.get("id")).toBe("project-id");
  });
  it("never opens a new window automatically after a successful save", async () => {
    mocks.insert.mockResolvedValue({ error: null });
    const open = vi.spyOn(window, "open").mockImplementation(() => null);
    await send();
    await new Promise(resolve => setTimeout(resolve, 750));
    expect(open).not.toHaveBeenCalled();
  });
});