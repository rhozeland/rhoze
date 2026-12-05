import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const script = readFileSync("public/waitlist-popup.js", "utf8");
type WaitlistWindow = Window & { __rzWaitlistPopup?: boolean; rzOpenAppWaitlist?: () => void };
const waitlistWindow = window as WaitlistWindow;

describe("app waitlist", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.setItem("rz-waitlist-popup", JSON.stringify({ at: Date.now(), joined: true }));
    document.body.innerHTML = "";
    delete waitlistWindow.__rzWaitlistPopup;
    window.eval(script);
  });
  afterEach(() => {
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
  it("allows requested app access even after the automatic popup was dismissed or joined", () => {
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
      p_project_line: "Rhozeland Project Atlas app early access", p_referrer: "",
    });
  });
  it("waits for scrolling and then delays the automatic popup by 15 seconds", () => {
    localStorage.removeItem("rz-waitlist-popup");
    delete waitlistWindow.__rzWaitlistPopup;
    window.eval(script);
    vi.advanceTimersByTime(20000);
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    window.dispatchEvent(new Event("scroll"));
    vi.advanceTimersByTime(14999);
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    vi.advanceTimersByTime(1);
    expect(document.querySelector('[role="dialog"]')).not.toBeNull();
    expect(document.querySelector('#rzwl-t')?.textContent).toBe('Rhozeland Project Atlas');
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    expect(JSON.parse(localStorage.getItem('rz-waitlist-popup') || '{}').joined).toBe(false);
    window.dispatchEvent(new Event("scroll"));
    vi.advanceTimersByTime(15000);
    expect(document.querySelector('[role="dialog"]')).toBeNull();
  });
  it('keeps joined visitors permanently opted out after closing the app popup', () => {
    waitlistWindow.rzOpenAppWaitlist?.();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(JSON.parse(localStorage.getItem('rz-waitlist-popup') || '{}').joined).toBe(true);
  });
});