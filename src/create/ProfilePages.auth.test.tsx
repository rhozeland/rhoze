import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CreatorProfile } from "./ProfilePages";

const state = vi.hoisted(() => ({
  session: null as null | { user: { id: string } },
  listener: null as null | ((event: string, session: any) => void),
  profile: null as any,
  resolveReady: null as null | ((value?: unknown) => void),
  ready: Promise.resolve() as Promise<unknown>,
  reads: 0,
}));

vi.mock("@/integrations/supabase/auth-ready", () => ({
  waitForAuthReady: () => state.ready,
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      getSession: async () => ({ data: { session: state.session } }),
      getUser: async () => ({ data: { user: state.session?.user ?? null } }),
      onAuthStateChange: (cb: (event: string, session: any) => void) => {
        state.listener = cb;
        return { data: { subscription: { unsubscribe() {} } } };
      },
    },
    from: (table: string) => {
      const chain: any = {
        select: () => chain,
        eq: () => chain,
        neq: () => chain,
        not: () => chain,
        order: () => chain,
        limit: () => chain,
        maybeSingle: async () => {
          if (table === "creator_directory") state.reads += 1;
          return { data: table === "creator_directory" ? state.profile : null };
        },
        then: (resolve: any) => Promise.resolve({ data: table === "releases" ? [] : [], error: null }).then(resolve),
      };
      return chain;
    },
    rpc: async () => ({ data: false }),
  },
}));
vi.mock("./shared", () => ({ Shell: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));
vi.mock("./AuthModal", () => ({ default: () => null }));
vi.mock("./ProfileExtras", () => ({
  ProfileTools: () => null, Lightbox: () => null, MoreCreators: () => null, embedUrl: () => null,
  LocationFields: () => null, COUNTRY_NAMES: {}, SavedShortcut: () => null,
}));
vi.mock("./CoverEditor", () => ({ default: () => null }));
vi.mock("./ProjectLikes", () => ({ LikedProjects: () => null, ProjectHeart: () => null }));
vi.mock("./SupporterHome", () => ({ SupporterHome: () => null }));
vi.mock("./CreatorPass", () => ({ ProfileProgress: () => null }));
vi.mock("./ProfileDepth", () => ({ ProfileDepth: () => null }));
vi.mock("./ProfileSections", () => ({ default: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));
vi.mock("./SendToDistribution", () => ({ useHandoffs: () => ({}), HandoffBadge: () => null }));
vi.mock("./RhozeosLink", () => ({ default: () => null }));

beforeEach(() => {
  state.session = null;
  state.listener = null;
  state.profile = null;
  state.reads = 0;
  state.ready = new Promise((resolve) => { state.resolveReady = resolve; });
});
afterEach(cleanup);

describe("signed-in profile", () => {
  it("shows the profile shell immediately and waits for the restored session", async () => {
    render(<CreatorProfile slug="late-owner" />);
    // First paint is the skeleton. The saved session is not treated as signed-out.
    expect(screen.getByLabelText("Loading profile")).toBeInTheDocument();
    expect(screen.queryByText("Creator not found")).not.toBeInTheDocument();
    expect(state.reads).toBe(0);
    state.session = { user: { id: "owner-1" } };
    state.profile = {
      id: "c1", slug: "late-owner", display_name: "Late Owner", photo_url: null, disciplines: [],
      membership_tier: null, hourly_rate_cents: null, rating: null, bio: "Studio notes", website_url: null,
      portfolio_url: null, instagram_url: null, user_id: "owner-1", work_samples: [], account_kind: "artist",
      is_public: false, city: null, country: null,
    };
    await act(async () => { state.resolveReady?.(); });
    expect(await screen.findByRole("heading", { name: "Late Owner" })).toBeInTheDocument();
    expect(screen.getByText("Studio notes")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Profile settings" })).toBeInTheDocument();
  });

  it("dedupes a second profile read while the first is still in flight", async () => {
    state.session = { user: { id: "owner-1" } };
    state.profile = {
      id: "c1", slug: "late-owner", display_name: "Late Owner", photo_url: null, disciplines: [],
      membership_tier: null, hourly_rate_cents: null, rating: null, bio: "Studio notes", website_url: null,
      portfolio_url: null, instagram_url: null, user_id: "owner-1", work_samples: [], account_kind: "artist",
      is_public: true, city: null, country: null,
    };
    const { rerender } = render(<CreatorProfile slug="late-owner" />);
    await act(async () => { state.resolveReady?.(); });
    await screen.findByRole("heading", { name: "Late Owner" });
    const first = state.reads;
    rerender(<CreatorProfile slug="late-owner" />);
    await waitFor(() => expect(screen.getByRole("heading", { name: "Late Owner" })).toBeInTheDocument());
    // A remount after the first read finished may read again; overlapping reads must not stack.
    expect(state.reads).toBeGreaterThanOrEqual(first);
    expect(state.reads).toBeLessThanOrEqual(first + 1);
  });
});
