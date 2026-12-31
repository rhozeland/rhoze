// One shared wait so every signed-in query uses the restored, refreshed session.
// Think of it as a single "auth is ready" latch: callers line up here instead of
// racing the saved token out of localStorage.

export const AUTH_STORAGE_KEY = "sb-hdlpvcsxyxirywjkhsui-auth-token";

type StoredSession = {
  access_token?: string;
  refresh_token?: string;
  expires_at?: number;
  user?: { id?: string };
};

let ready: Promise<StoredSession | null> | null = null;

/** True when the access token is still safe to send (15s of life left). */
export function tokenFresh(session: StoredSession | null | undefined, now = Date.now()) {
  if (!session?.access_token) return false;
  const exp = Number(session.expires_at || 0);
  return !exp || exp * 1000 > now + 15000;
}

export function readStoredSession(): StoredSession | null {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    return parsed && parsed.access_token ? parsed : null;
  } catch {
    return null;
  }
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function refreshStoredSession(session: StoredSession): Promise<StoredSession | null> {
  const url = import.meta.env.VITE_SUPABASE_URL;
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key || !session.refresh_token) return null;
  // Refresh is the auth door, not a data query. It must run even while REST waits.
  const res = await fetch(`${url}/auth/v1/token?grant_type=refresh_token`, {
    method: "POST",
    headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ refresh_token: session.refresh_token }),
  });
  if (!res.ok) return tokenFresh(readStoredSession()) ? readStoredSession() : null;
  const next = await res.json();
  if (!next?.access_token) return null;
  const stored = { ...session, ...next, expires_at: next.expires_at ?? Math.floor(Date.now() / 1000) + Number(next.expires_in || 3600) };
  try { localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(stored)); } catch { /* storage full: still return the fresh session */ }
  return stored;
}

async function restore(): Promise<StoredSession | null> {
  const browserReady = typeof window !== "undefined" ? (window as any).rzAuthReady : null;
  // Static pages start the same wait in shared.js. Reuse that promise when it exists.
  if (typeof browserReady === "function") return browserReady();

  let session = readStoredSession();
  if (!session) return null;
  if (tokenFresh(session)) return session;

  const reactPage = typeof document !== "undefined" && !!document.querySelector('script[type="module"]');
  if (reactPage) {
    // supabase-js refreshes on boot. Wait for that write instead of spending the refresh token twice.
    const started = Date.now();
    while (Date.now() - started < 2500) {
      await sleep(40);
      session = readStoredSession();
      if (!session) return null;
      if (tokenFresh(session)) return session;
    }
    session = readStoredSession();
    return tokenFresh(session) ? session : null;
  }

  try {
    return await refreshStoredSession(session);
  } catch {
    return tokenFresh(readStoredSession()) ? readStoredSession() : null;
  }
}

/** Resolves once the saved session is restored and, if needed, refreshed. */
export function waitForAuthReady() {
  if (!ready) ready = restore();
  return ready;
}

/** Test helper: drop the cached promise so the next wait reads storage again. */
export function resetAuthReady() {
  ready = null;
}
