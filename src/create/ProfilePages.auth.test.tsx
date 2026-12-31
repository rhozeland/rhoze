import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CreatorProfile } from "./ProfilePages";

const state = vi.hoisted(() => ({
  session: null as null | { user: { id: string } },
  listener: null as null | ((event: string, session: any) => void),
  profile: null as any,
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      getSession: async () => ({ data: { session: state.session } }),
      onAuthStateChange: (cb: (event: string, session: any) => void) => {
        state.listener = cb;
        return { data: { subscription: { unsubscribe() {} } } };
      },
    },
    from: (table: string) => {
      const chain: any = {
        select: () => chain,
        eq: () => chain,
        order: () => chain,
        limit: () => chain,
        maybeSingle: async () => ({ data: table === "creator_directory" ? state.profile : null }),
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
});
afterEach(cleanup);

describe("signed-in profile", () => {
  it("loads the owner profile when the session arrives after the first empty read", async () => {
    render(<CreatorProfile slug="late-owner" />);
    // First paint can happen before storage restores the session. Stay on the skeleton, not an empty profile.
    expect(screen.queryByText("Creator not found")).not.toBeInTheDocument();
    await waitFor(() => expect(state.listener).toBeTruthy());
    state.session = { user: { id: "owner-1" } };
    state.profile = {
      id: "c1", slug: "late-owner", display_name: "Late Owner", photo_url: null, disciplines: [],
      membership_tier: null, hourly_rate_cents: null, rating: null, bio: "Studio notes", website_url: null,
      portfolio_url: null, instagram_url: null, user_id: "owner-1", work_samples: [], account_kind: "artist",
      is_public: false, city: null, country: null,
    };
    await act(async () => { state.listener?.("SIGNED_IN", state.session); });
    expect(await screen.findByRole("heading", { name: "Late Owner" })).toBeInTheDocument();
    expect(screen.getByText("Studio notes")).toBeInTheDocument();
  });
});
