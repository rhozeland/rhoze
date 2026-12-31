import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import SendToDistribution from "./SendToDistribution";

const mocks = vi.hoisted(() => ({ insert: vi.fn(), invoke: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  auth: { getSession: async () => ({ data: { session: null } }) },
  from: () => ({ insert: mocks.insert }),
  functions: { invoke: mocks.invoke },
} }));

afterEach(() => { cleanup(); vi.restoreAllMocks(); mocks.invoke.mockReset(); });
const project = { id: "project-id", title: "Just Call Me", creator_name: "Ess B", slug: "just-call-me-ess-b", status: "published", answers: { description: "A Toronto session." } };
async function send() {
  render(<SendToDistribution project={project} isOwner />);
  fireEvent.click(screen.getByRole("button", { name: "Send" }));
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  fireEvent.click(screen.getByRole("button", { name: "Send to Rhoze" }));
  return screen.findByRole("button", { name: "Open in Rhoze" });
}

describe("click-only distribution hand-off", () => {
  it("opens RhozeOS through the signed account handoff", async () => {
    mocks.insert.mockResolvedValue({ error: { message: "Unavailable" } });
    mocks.invoke.mockResolvedValue({ data: { redirect: "https://rhozeland.app/handoff?token=abc" }, error: null });
    const assign = vi.fn();
    vi.stubGlobal("location", { ...window.location, assign });
    const button = await send();
    fireEvent.click(button);
    await vi.waitFor(() => expect(mocks.invoke).toHaveBeenCalledWith("handoff-create", expect.objectContaining({ body: expect.objectContaining({ release_id: "project-id" }) })));
    expect(assign).toHaveBeenCalledWith("https://rhozeland.app/handoff?token=abc");
    expect(mocks.insert).toHaveBeenCalledWith(expect.objectContaining({ project_id: "project-id", pitch: "A Toronto session.", open_for_backers: false }));
  });
  it("leaves Open for backers off until the creator turns it on", () => {
    render(<SendToDistribution project={project} isOwner />);
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(screen.getByRole("switch", { name: "Open for backers" })).not.toBeChecked();
    fireEvent.click(screen.getByRole("switch", { name: "Open for backers" }));
    expect(screen.getByRole("switch", { name: "Open for backers" })).toBeChecked();
  });
  it("keeps the pitch step available when the record cannot be saved", async () => {
    mocks.insert.mockRejectedValue(new Error("Offline"));
    const button = await send();
    expect(button).toBeInTheDocument();
  });
  it("never opens a new window automatically after a successful save", async () => {
    mocks.insert.mockResolvedValue({ error: null });
    const open = vi.spyOn(window, "open").mockImplementation(() => null);
    await send();
    await new Promise(resolve => setTimeout(resolve, 750));
    expect(open).not.toHaveBeenCalled();
  });
  it("closes the centered dialog with Escape and never shows token jargon on the card", () => {
    render(<SendToDistribution project={project} isOwner />);
    expect(screen.queryByText(/fungible/i)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(screen.getByRole("dialog", { name: "Send to distribution" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Send to Rhoze" })).toBeInTheDocument();
    expect(screen.getByText("Open this project on Rhoze. Your project page and Rhoze points come with you.")).toBeInTheDocument();
    expect(screen.queryByText(/test network/i)).toBeNull();
    expect(screen.getByRole("textbox", { name: /one-line pitch/i }).tagName).toBe("TEXTAREA");
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: "Send to distribution" })).toBeNull();
  });
});
