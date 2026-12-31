import { cleanup, render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import RhozeosLink from "./RhozeosLink";

const state = vi.hoisted(() => ({
  select: "" as string,
  error: null as null | { message: string },
}));

vi.mock("@/integrations/supabase/auth-ready", () => ({
  waitForAuthReady: async () => ({ user: { id: "owner-1" } }),
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      getUser: async () => ({ data: { user: { id: "owner-1" } } }),
    },
    from: () => {
      const chain: any = {
        select: (cols: string) => { state.select = cols; return chain; },
        eq: () => chain,
        maybeSingle: async () => ({ data: state.error ? null : { rhozeos_user_id: null }, error: state.error }),
      };
      return chain;
    },
  },
}));

beforeEach(() => {
  state.select = "";
  state.error = null;
});
afterEach(cleanup);

describe("Rhozeos link", () => {
  it("does not ask for the undeployed status column", async () => {
    render(<RhozeosLink />);
    await waitFor(() => expect(state.select).toBe("rhozeos_user_id"));
    expect(state.select).not.toContain("status");
    const src = readFileSync("src/create/RhozeosLink.tsx", "utf8");
    expect(src).not.toContain('select("status');
  });

  it("hides the pill when the link query fails", async () => {
    state.error = { message: "column rhozeos_links.status does not exist" };
    const { container } = render(<RhozeosLink />);
    await waitFor(() => expect(container.querySelector(".rz-link-pill")).toBeNull());
  });
});
