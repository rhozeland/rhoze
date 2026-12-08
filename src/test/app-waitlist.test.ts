import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const core = readFileSync("public/rz-waitlist.js", "utf8");
const script = readFileSync("public/waitlist-popup.js", "utf8");
type WaitlistWindow = Window & { __rzWaitlistPopup?: boolean; rzWaitlist?: unknown; rzOpenAppWaitlist?: () => void };
const waitlistWindow = window as WaitlistWindow;

describe("app waitlist", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.setItem("rz-waitlist-popup", JSON.stringify({ at: Date.now(), joined: true }));
    document.body.innerHTML = "";
    delete waitlistWindow.__rzWaitlistPopup;
    delete waitlistWindow.rzWaitlist;
    window.eval(core);
    window.eval(script);
  });
  afterEach(() => {
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
  it("opens on request even after an earlier dismissal or signup", () => {
    waitlistWindow.rzOpenAppWaitlist?.();
    expect(document.querySelector('[role="dialog"]')).not.toBeNull();
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    waitlistWindow.rzOpenAppWaitlist?.();
    expect(document.querySelector('[role="dialog"]')).not.toBeNull();
  });
  it("identifies app signups in the existing waitlist", () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ status: "duplicate" }) });
    vi.stubGlobal("fetch", fetchMock);
    waitlistWindow.rzOpenAppWaitlist?.();
    const email = document.querySelector<HTMLInputElement>('input[type="email"]');
    if (!email) throw new Error("Missing email input");
    email.value = "app-waitlist-test@example.com";
    document.querySelector<HTMLButtonElement>('.rzwl-roles button')?.click();
    document.querySelector("form")?.dispatchEvent(new Event("submit", { cancelable: true }));
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      p_email: "app-waitlist-test@example.com", p_role: "artist",
      p_project_line: "RhozeOS early access", p_referrer: "",
    });
  });
  it("never opens by itself, and names the popup RhozeOS early access", () => {
    localStorage.removeItem("rz-waitlist-popup");
    delete waitlistWindow.__rzWaitlistPopup;
    window.eval(script);
    window.dispatchEvent(new Event("scroll"));
    vi.advanceTimersByTime(60000);
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    waitlistWindow.rzOpenAppWaitlist?.();
    expect(document.querySelector('#rzwl-t')?.textContent).toBe('RhozeOS early access');
    expect(script).not.toMatch(/Atlas|School|into a coin/);
  });
  it('keeps joined visitors permanently opted out after closing the app popup', () => {
    waitlistWindow.rzOpenAppWaitlist?.();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(JSON.parse(localStorage.getItem('rz-waitlist-popup') || '{}').joined).toBe(true);
  });
});