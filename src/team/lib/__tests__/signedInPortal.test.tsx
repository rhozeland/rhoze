// Renders the signed-in team portal the way team.html does, so a render crash
// shows up here instead of only on rhozeland.com.
import { StrictMode } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { HashRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TooltipProvider } from "@/components/ui/tooltip";
import TeamApp from "@/team/TeamApp";
import { AuthProvider } from "@/team/lib/auth";
import PortalShell from "@/team/components/PortalShell";
import { PortalErrorBoundary } from "@/team/components/PortalFallback";

const admin = {
  id: "admin-1",
  email: "ada@rhozeland.com",
  user_metadata: { display_name: "Ada Lovelace" },
};

const rows: Record<string, unknown> = {
  user_roles: [{ role: "admin" }],
  huddle_objectives: [],
  huddle_roster: [{ user_id: admin.id, sort_order: 1, active: true, group_key: "team" }],
  huddles: [{
    id: "huddle-1",
    title: "Huddle recap",
    held_at: "2026-12-28T22:30:00Z",
    decisions: "Ship the portal board.",
    decision_items: ["Ship the portal board."],
    notes: "Ship the portal board.",
    notes_url: null,
    summary: "The board is ready for review.",
    analysis: { themes: ["Portal"], risks: [], next: ["Review the board"] },
    group_key: "team",
  }],
  profiles: {
    id: admin.id,
    display_name: "Ada Lovelace",
    email: admin.email,
    department: "operations",
    avatar_url: null,
    employment_status: "active",
  },
  tasks: [
    {
      id: "task-1",
      owner_id: admin.id,
      title: "Ship the portal",
      urgent: true,
      important: true,
      done: false,
      due_date: null,
      assigned_to: null,
      assigned_by: null,
      scope: "personal",
      department: null,
      release_id: null,
      created_at: "2026-12-18T00:00:00Z",
    },
  ],
  releases: [{ id: "rel-1", title: "Runner's Club", kind: "client" }],
  rz_notifications: [],
  creator_directory: null,
};

function resultFor(table: string, single: boolean) {
  const row = rows[table];
  const data = single ? (Array.isArray(row) ? row[0] ?? null : row ?? null) : Array.isArray(row) ? row : row ? [row] : [];
  return Promise.resolve({ data, error: null });
}

function query(table: string) {
  let single = false;
  const chain: Record<string, unknown> = {};
  const self = () => chain;
  chain.select = self;
  chain.eq = self;
  chain.in = self;
  chain.order = self;
  chain.limit = self;
  chain.neq = self;
  chain.is = self;
  chain.maybeSingle = () => {
    single = true;
    return resultFor(table, true);
  };
  chain.then = (resolve: (value: unknown) => unknown, reject: (reason: unknown) => unknown) =>
    resultFor(table, single).then(resolve, reject);
  return chain;
}

// Same rule as @supabase/realtime-js: a second listener on a channel that
// already subscribed throws, which is what blanked the signed-in portal.
const channels = new Map<string, { subscribed: boolean }>();
function realtimeChannel(name: string) {
  let state = channels.get(name);
  if (!state) {
    state = { subscribed: false };
    channels.set(name, state);
  }
  const channel = {
    on() {
      if (state!.subscribed) {
        throw new Error(`cannot add \`postgres_changes\` callbacks for realtime:${name} after \`subscribe()\`.`);
      }
      return channel;
    },
    subscribe() {
      state!.subscribed = true;
      return channel;
    },
  };
  return channel;
}

const authMocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  getUser: vi.fn(),
  onAuthStateChange: vi.fn(),
  signOut: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: authMocks,
    from: (table: string) => query(table),
    channel: (name: string) => realtimeChannel(name),
    removeChannel: (channel: { topic?: string }) => {
      if (channel?.topic) channels.delete(channel.topic);
    },
    rpc: vi.fn(async () => ({ data: null, error: null })),
    storage: { from: () => ({ createSignedUrl: async () => ({ data: null }), upload: async () => ({ error: null }), remove: async () => ({ error: null }) }) },
    functions: { invoke: vi.fn(async () => ({ data: null, error: { message: "offline" } })) },
  },
}));

function Portal() {
  return (
    <StrictMode>
      <PortalErrorBoundary>
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
          <HashRouter>
            <AuthProvider>
              <TooltipProvider>
                <PortalShell>
                  <TeamApp />
                </PortalShell>
              </TooltipProvider>
            </AuthProvider>
          </HashRouter>
        </QueryClientProvider>
      </PortalErrorBoundary>
    </StrictMode>
  );
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  channels.clear();
  rows.user_roles = [{ role: "admin" }];
  window.location.hash = "";
});

async function openPortal(role: "admin" | "employee") {
  rows.user_roles = [{ role }];
  const errors: unknown[] = [];
  const spy = vi.spyOn(console, "error").mockImplementation((...args) => {
    errors.push(args);
  });
  authMocks.getSession.mockResolvedValue({ data: { session: { user: admin } }, error: null });
  authMocks.getUser.mockResolvedValue({ data: { user: admin }, error: null });
  authMocks.onAuthStateChange.mockReturnValue({ data: { subscription: { unsubscribe: vi.fn() } } });
  window.location.hash = "#/";
  // The smoke test checks the page, not the one-time update note.
  localStorage.setItem("rz-whats-new:admin-1:portal-2026-12", "1");
  render(<Portal />);
  const heading = await screen.findByRole("heading", { name: /today/i }, { timeout: 4000 });
  expect(heading).toBeTruthy();
  expect(screen.queryByRole("heading", { name: /hit a problem/i })).toBeNull();
  // Phone header and desktop bar each mount a bell. Both have to stay up.
  expect(screen.getAllByRole("button", { name: "Notifications" }).length).toBeGreaterThan(1);
  const crash = errors.find((args) => String(args).includes("team portal") || String(args).includes("The above error") || String(args).includes("subscribe()"));
  expect(crash, JSON.stringify(errors.map((args) => String(args).slice(0, 500)))).toBeUndefined();
  spy.mockRestore();
}

describe("signed-in team portal", () => {
  it("draws the dashboard for an admin instead of the crash card", async () => {
    await openPortal("admin");
  });
  it("draws the dashboard for an employee instead of the crash card", async () => {
    await openPortal("employee");
  });
});
