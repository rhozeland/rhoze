import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AUTH_STORAGE_KEY, readStoredSession, resetAuthReady, tokenFresh, waitForAuthReady } from "./auth-ready";

const fresh = {
  access_token: "fresh-token",
  refresh_token: "refresh-token",
  expires_at: Math.floor(Date.now() / 1000) + 3600,
  user: { id: "user-1" },
};

beforeEach(() => {
  resetAuthReady();
  localStorage.clear();
  delete (window as any).rzAuthReady;
  delete (window as any).__rzAuthReadyPromise;
});
afterEach(() => {
  resetAuthReady();
  localStorage.clear();
  vi.unstubAllGlobals();
});

describe("auth ready", () => {
  it("treats a token with life left as fresh and an expired token as stale", () => {
    expect(tokenFresh(fresh)).toBe(true);
    expect(tokenFresh({ ...fresh, expires_at: Math.floor(Date.now() / 1000) - 10 })).toBe(false);
    expect(tokenFresh(null)).toBe(false);
  });

  it("returns the saved session when the token is still fresh", async () => {
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(fresh));
    await expect(waitForAuthReady()).resolves.toMatchObject({ access_token: "fresh-token" });
    expect(readStoredSession()?.user?.id).toBe("user-1");
  });

  it("reuses one promise so parallel callers share the same restore", async () => {
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(fresh));
    const a = waitForAuthReady();
    const b = waitForAuthReady();
    expect(a).toBe(b);
    await a;
  });

  it("waits for the browser helper when shared.js already started the restore", async () => {
    let resolveReady: (value: unknown) => void = () => {};
    (window as any).rzAuthReady = () => new Promise((resolve) => { resolveReady = resolve; });
    const pending = waitForAuthReady();
    let settled = false;
    pending.then(() => { settled = true; });
    await Promise.resolve();
    expect(settled).toBe(false);
    resolveReady(fresh);
    await expect(pending).resolves.toMatchObject({ access_token: "fresh-token" });
  });

  it("refreshes a stale token on a static page and stores the new session", async () => {
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify({
      ...fresh,
      access_token: "stale-token",
      expires_at: Math.floor(Date.now() / 1000) - 30,
    }));
    vi.stubEnv("VITE_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "anon-key");
    vi.stubGlobal("fetch", vi.fn(async () => ({
      ok: true,
      json: async () => ({ access_token: "new-token", refresh_token: "new-refresh", expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600 }),
    })));
    await expect(waitForAuthReady()).resolves.toMatchObject({ access_token: "new-token" });
    expect(readStoredSession()?.access_token).toBe("new-token");
  });
});
