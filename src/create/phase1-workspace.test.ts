import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { approvalCreatesHostedInvoice, canApproveEstimate, canCreateUpfrontInvoice, estimateTotalCents, invoiceCreatedOnSend, paymentAmountCents } from "../../supabase/functions/_shared/estimate-flow";
import { canStartInPagePay, declineLeavesPayable, paymentIdempotencyKey, visibleInvoice, webhookMayWriteStatus } from "../../supabase/functions/_shared/payment-guard";
import { defaultAttachAudience, drivePreviewUrl, shouldProxyDriveBytes, visibleBrowseFiles } from "../../supabase/functions/_shared/file-access";
import { maySendWorkspaceEmail, workspaceEmailMode } from "../../supabase/functions/_shared/workspace-email";

describe("estimate approval", () => {
  it("lets the owner approve only a sent estimate that is still valid", () => {
    expect(canApproveEstimate({ owner: true, status: "sent", validUntil: "2027-01-15", now: new Date("2026-12-29") })).toBe(true);
    expect(canApproveEstimate({ owner: false, status: "sent" })).toBe(false);
    expect(canApproveEstimate({ owner: true, status: "draft" })).toBe(false);
    expect(canApproveEstimate({ owner: true, status: "sent", validUntil: "2026-12-01", now: new Date("2026-12-29") })).toBe(false);
  });

  it("does not create an invoice when the estimate is sent", () => {
    expect(invoiceCreatedOnSend()).toBe(false);
    expect(canCreateUpfrontInvoice({ team: true, owner: false, estimateStatus: "sent", releaseStatus: "proposal_sent" })).toBe(false);
    expect(canCreateUpfrontInvoice({ team: false, owner: true, estimateStatus: "accepted", releaseStatus: "accepted" })).toBe(true);
  });
});

describe("payment amount", () => {
  it("charges the stored invoice and ignores a client amount", () => {
    expect(paymentAmountCents(250000, 100)).toBe(250000);
    expect(paymentAmountCents(250000, 999999)).toBe(250000);
    expect(estimateTotalCents([{ label: "Film", qty: 1, unit_cents: 200000 }, { label: "Stills", qty: 2, unit_cents: 25000 }])).toBe(250000);
  });

  it("leaves a declined card able to pay again", () => {
    expect(approvalCreatesHostedInvoice()).toBe(false);
    expect(declineLeavesPayable("unpaid")).toBe(true);
    expect(canStartInPagePay({ status: "unpaid", square_invoice_id: null }).ok).toBe(true);
  });

  it("blocks a second tab while a payment lock is fresh", () => {
    const now = Date.parse("2026-12-29T12:00:00Z");
    expect(canStartInPagePay({ status: "unpaid", pay_lock_at: "2026-12-29T11:59:30Z" }, now).reason).toBe("locked");
    expect(canStartInPagePay({ status: "unpaid", square_invoice_id: "inv_hosted" }).reason).toBe("hosted");
    expect(paymentIdempotencyKey("11111111-1111-1111-1111-111111111111")).toMatch(/c$/);
  });

  it("does not let a canceled webhook overwrite a paid row", () => {
    expect(webhookMayWriteStatus("paid", "canceled")).toBe(false);
    expect(webhookMayWriteStatus("paid", "unpaid")).toBe(false);
    expect(webhookMayWriteStatus("unpaid", "paid")).toBe(true);
    expect(webhookMayWriteStatus("paid", "refunded")).toBe(true);
    expect(visibleInvoice({ amount_cents: 0, kind: "change_order" })).toBe(false);
  });
});

describe("file visibility", () => {
  it("hides team-only and deleted files from the client browser", () => {
    const rows = [
      { id: "1", audience: "team", drive_parent_id: null },
      { id: "2", audience: "team_and_client", drive_parent_id: null },
      { id: "3", audience: "team_and_client", drive_parent_id: "fold", deleted_at: "2026-12-01" },
    ];
    expect(visibleBrowseFiles(rows, false, null).map((row) => row.id)).toEqual(["2"]);
    expect(defaultAttachAudience(true)).toBe("team_only");
    expect(shouldProxyDriveBytes("video/mp4", 80_000_000)).toBe(false);
    expect(shouldProxyDriveBytes("image/jpeg", 1200)).toBe(true);
    expect(drivePreviewUrl("abc123")).toContain("/file/d/abc123/preview");
  });
});

describe("email kill switch", () => {
  it("defaults to allowlist and blocks a real client address", () => {
    expect(workspaceEmailMode(undefined)).toBe("allowlist");
    expect(maySendWorkspaceEmail({ to: "client@example.com", mode: "allowlist" }).send).toBe(false);
    expect(maySendWorkspaceEmail({ to: "team@rhozeland.com", mode: "allowlist" }).send).toBe(true);
    expect(maySendWorkspaceEmail({ to: "ada@example.com", mode: "allowlist", allowlist: "ada@example.com" }).send).toBe(true);
  });
});

describe("phase 1 source guards", () => {
  it("keeps approval, pay, drive, and start fixes in source", () => {
    expect(readFileSync("supabase/functions/estimate-approve/index.ts", "utf8")).toContain("canApproveEstimate");
    expect(readFileSync("supabase/functions/square-pay-invoice/index.ts", "utf8")).toContain("paymentAmountCents");
    expect(readFileSync("supabase/functions/square-pay-invoice/index.ts", "utf8")).not.toContain("/cancel");
    expect(readFileSync("supabase/functions/square-create-invoice/index.ts", "utf8")).toContain("hosted");
    expect(readFileSync("supabase/functions/square-pay-config/index.ts", "utf8")).toContain("oauth2/token/status");
    expect(readFileSync("docs/apply_client_workspace_phase1.sql", "utf8")).toContain("google-drive-sync");
    expect(readFileSync("src/team/pages/Projects.tsx", "utf8")).toContain("#/projects/client/");
    expect(readFileSync("supabase/functions/google-drive-workspace-files/index.ts", "utf8")).toContain("shouldProxyDriveBytes");
    expect(readFileSync("src/start/StartIntake.tsx", "utf8")).toContain("window.scrollTo(0, 0)");
    expect(readFileSync("docs/apply_client_workspace_phase1.sql", "utf8")).toContain("rz_approve_estimate");
    expect(readFileSync("src/team/admin-project/preview-model.ts", "utf8")).toContain("ada@example.com");
    expect(readFileSync("src/team/admin-project/preview-model.ts", "utf8")).not.toMatch(/sohan|vibrant|capital conquest/i);
  });
});
