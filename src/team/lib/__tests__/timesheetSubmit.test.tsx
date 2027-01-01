import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import TimesheetEditor from "../../components/TimesheetEditor";

const db = vi.hoisted(() => {
  const updates: Record<string, unknown>[] = [];
  const sheet = { id: "sheet-1", status: "draft", standard_version: 0 };
  // One worked block with a sentence, no project and no area.
  const entry = { id: "entry-1", deliverable: "Reviewed the app and recorded notes.", hours: 2, work_type: "standard" };
  const query = (table: string) => {
    let patch: Record<string, unknown> | null = null;
    const result = () => {
      if (table === "timesheets" && patch) {
        // Same gate as the live timesheet_guard_submit trigger: no wrap-up on this sheet.
        if (patch.status === "submitted" && Number(patch.standard_version ?? 0) >= 1) {
          return { data: null, error: { message: "Add a short wrap-up before submitting." } };
        }
        updates.push(patch);
        return { data: null, error: null };
      }
      if (table === "timesheets") return { data: sheet, error: null };
      return { data: table === "timesheet_entries" ? [entry] : [], error: null };
    };
    const chain: any = new Proxy({}, {
      get: (_, key) => {
        if (key === "then") return (ok: any, fail: any) => Promise.resolve(result()).then(ok, fail);
        if (key === "update") return (next: Record<string, unknown>) => { patch = next; return chain; };
        return () => chain;
      },
    });
    return chain;
  };
  return { updates, query };
});

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: db.query, rpc: async () => ({ data: [], error: null }) },
}));
vi.mock("../financeAccess", () => ({ useFinanceAccess: () => ({ hasFinance: false }) }));

afterEach(() => cleanup());

describe("submitting a timesheet", () => {
  it("goes through with no wrap-up and no project on the block", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <TimesheetEditor periodId="period-1" userId="user-1" />
      </QueryClientProvider>,
    );
    await screen.findByDisplayValue("Reviewed the app and recorded notes.");
    fireEvent.click(screen.getByRole("button", { name: "Submit for approval" }));
    await waitFor(() => expect(db.updates).toHaveLength(1));
    expect(db.updates[0].status).toBe("submitted");
  });
});
