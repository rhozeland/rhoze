import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { deriveInvoiceFields, paidAmountMatches, paidCentsFromEvent } from "../../supabase/functions/_shared/invoice-fields";
import { clientCanSeeFile, uploadTooLarge, visibleFiles } from "../../supabase/functions/_shared/file-access";
import { stripHeader, utf8Base64Url } from "../../supabase/functions/_shared/mail-encode";

describe("invoice fields", () => {
  it("ignores a client amount, email, and kind", () => {
    const fields = deriveInvoiceFields({
      team: false,
      body: { amount_cents: 100, email: "other@example.com", kind: "milestone", title: "Cheap", description: "nope" },
      proposalPrice: 250000,
      proposalScope: "A night film",
      releaseTitle: "Night Drive",
      releaseEmail: "ada@example.com",
    });
    expect(fields.kind).toBe("full_upfront");
    expect(fields.amount).toBe(250000);
    expect(fields.email).toBe("ada@example.com");
    expect(fields.title).toBe("Night Drive");
  });

  it("lets the team keep a milestone kind and amount", () => {
    const fields = deriveInvoiceFields({
      team: true,
      body: { kind: "milestone", amount_cents: 120000, milestone_id: "m1" },
      proposalPrice: 250000,
      proposalScope: "A night film",
      releaseTitle: "Night Drive",
      releaseEmail: "ada@example.com",
    });
    expect(fields.kind).toBe("milestone");
    expect(fields.amount).toBe(120000);
    expect(fields.milestoneId).toBe("m1");
  });

  it("advances only when the paid amount matches the invoice", () => {
    expect(paidAmountMatches(250000, 250000)).toBe(true);
    expect(paidAmountMatches(250000, 100)).toBe(false);
    expect(paidCentsFromEvent({ payment_requests: [{ total_completed_amount_money: { amount: 250000 } }] }, null)).toBe(250000);
  });
});

describe("file audience", () => {
  it("hides team-only files from clients", () => {
    expect(clientCanSeeFile("team", false)).toBe(false);
    expect(clientCanSeeFile("team_and_client", false)).toBe(true);
    expect(visibleFiles([{ audience: "team" }, { audience: "public" }], false)).toEqual([{ audience: "public" }]);
  });

  it("rejects an upload over 15 MB", () => {
    const big = "A".repeat(Math.ceil((15 * 1024 * 1024 + 10) * 4 / 3));
    expect(uploadTooLarge(big)).toBe(true);
    expect(uploadTooLarge("AAAA")).toBe(false);
  });
});

describe("mail encoding", () => {
  it("encodes a curly apostrophe and strips header breaks", () => {
    expect(stripHeader("Night\r\nDrive")).toBe("Night Drive");
    expect(() => utf8Base64Url("Night Drive’s cut")).not.toThrow();
    expect(utf8Base64Url("Night Drive’s cut")).not.toMatch(/[+/=]/);
  });
});

describe("launch source guards", () => {
  it("keeps the invoice, files, webhook, and SQL fixes in source", () => {
    expect(readFileSync("supabase/functions/square-create-invoice/index.ts", "utf8")).toContain("deriveInvoiceFields");
    expect(readFileSync("supabase/functions/google-drive-workspace-files/index.ts", "utf8")).toContain("visibleFiles");
    expect(readFileSync("supabase/functions/google-drive-workspace-files/index.ts", "utf8")).toContain("media.ok");
    expect(readFileSync("supabase/functions/square-webhook/index.ts", "utf8")).toContain('dup?.code === "23505"');
    expect(readFileSync("supabase/functions/square-webhook/index.ts", "utf8")).toContain("next === \"paid\" && !amountOk");
    expect(readFileSync("docs/apply_client_workspace.sql", "utf8")).toContain("/open-' || f.id::text");
    expect(readFileSync("supabase/functions/square-sync/index.ts", "utf8")).toContain("if (!token)");
    expect(readFileSync("supabase/functions/notify-workspace-message/index.ts", "utf8")).toContain("message.author_id !== user.id");
    expect(readFileSync("supabase/functions/google-calendar-book/index.ts", "utf8")).toContain("booking_id");
    expect(readFileSync("docs/apply_client_workspace.sql", "utf8")).not.toContain("Existing /start briefs waiting");
    expect(readFileSync("docs/apply_client_workspace.sql", "utf8")).toContain("audience in ('team_and_client', 'public')");
    expect(readFileSync("src/create/client-workspace.tsx", "utf8")).not.toContain("Enable the Lovable Google Drive connector");
    expect(readFileSync("src/create/client-workspace.tsx", "utf8")).toContain("row_id: rowId");
  });
});
