import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { approvalCreatesHostedInvoice, canApproveEstimate, canCreateUpfrontInvoice, estimateTotalCents, invoiceCreatedOnSend, paymentAmountCents } from "../../supabase/functions/_shared/estimate-flow";
import { canStartInPagePay, declineLeavesPayable, paymentIdempotencyKey, visibleInvoice, webhookMayWriteStatus } from "../../supabase/functions/_shared/payment-guard";
import { defaultAttachAudience, drivePreviewUrl, shouldProxyDriveBytes, visibleBrowseFiles } from "../../supabase/functions/_shared/file-access";
import { clientReaderPermissionId, driveShareBody, driveShareGatewayPath, driveShareIsSafe, shouldRevokeDriveShare } from "../../supabase/functions/_shared/drive-share";
import { maySendWorkspaceEmail, workspaceEmailMode } from "../../supabase/functions/_shared/workspace-email";
import { cronRequestAllowed, cronVaultAllowed } from "../../supabase/functions/_shared/cron-auth";
import { checkoutCanInvoice, checkoutCanPay, checkoutCopy } from "./checkout-state";
import { fileShowsThumb, fileTypeLabel } from "./client-access";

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

  it("shares large videos quietly, read-only, and revokes when the client loses the file", () => {
    const path = driveShareGatewayPath("vid123");
    const body = driveShareBody("ada@example.com");
    expect(path).toContain("sendNotificationEmail=false");
    expect(body).toEqual({ type: "user", role: "reader", emailAddress: "ada@example.com" });
    expect(driveShareIsSafe(path, body)).toBe(true);
    expect(shouldRevokeDriveShare({ audience: "team", clientHasAccess: true })).toBe(true);
    expect(shouldRevokeDriveShare({ audience: "team_and_client", clientHasAccess: false })).toBe(true);
    expect(shouldRevokeDriveShare({ audience: "team_and_client", clientHasAccess: true })).toBe(false);
    expect(clientReaderPermissionId([
      { id: "owner", type: "user", role: "owner", emailAddress: "team@rhozeland.com" },
      { id: "ada-read", type: "user", role: "reader", emailAddress: "ada@example.com" },
    ], "ada@example.com")).toBe("ada-read");
    expect(readFileSync("supabase/functions/google-drive-workspace-files/index.ts", "utf8")).toContain("action === \"revoke\"");
    expect(readFileSync("src/team/admin-project/AdminProject.tsx", "utf8")).toContain("action: \"revoke\"");
  });

  it("uses real stills for images and video, and type names for the rest", () => {
    expect(fileShowsThumb("image/jpeg", "/images/cozal-holy-water-thumb.webp")).toBe(true);
    expect(fileShowsThumb("video/mp4", "/images/holy-water-thumb.jpg")).toBe(true);
    expect(fileShowsThumb("application/pdf", "/images/holy-water-thumb.jpg")).toBe(false);
    expect(fileTypeLabel("application/pdf")).toBe("PDF");
    expect(fileTypeLabel(null)).toBe("Document");
    expect(readFileSync("src/create/WorkspaceFiles.tsx", "utf8")).toContain("rz-file-glyph");
    expect(readFileSync("src/create/WorkspaceFiles.tsx", "utf8")).not.toContain("rz-file-tile");
  });
});

describe("checkout states", () => {
  it("keeps preview unpaid and blocks a second tap while a charge is pending", () => {
    expect(checkoutCopy("preview", "CAD 2,500")).toBe("Preview only. Payments are unavailable here.");
    expect(checkoutCanPay("preview")).toBe(false);
    expect(checkoutCanInvoice("preview")).toBe(false);
    expect(checkoutCanPay("pending")).toBe(false);
    expect(checkoutCanPay("uncertain")).toBe(false);
    expect(checkoutCanPay("failed")).toBe(true);
    expect(checkoutCopy("paid", "CAD 2,500")).toBe("Paid · CAD 2,500");
    const form = readFileSync("src/create/SquarePayForm.tsx", "utf8");
    expect(form).toContain("web.squarecdn.com/v1/square.js");
    expect(form).toContain("card.attach(\"#rz-square-card\")");
    expect(form).not.toContain("rz-card-preview");
    expect(form).not.toContain("Card number");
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
    expect(readFileSync("src/create/client-workspace.tsx", "utf8")).toContain("Review your estimate");
    expect(readFileSync("src/create/client-workspace.tsx", "utf8")).toContain("Request changes");
    expect(readFileSync("src/create/client-workspace.tsx", "utf8")).toContain("Approve estimate");
    expect(readFileSync("src/create/ProjectDashboard.tsx", "utf8")).toContain("One timeline only");
    expect(readFileSync("src/team/admin-project/AdminProject.tsx", "utf8")).toContain("Send revised estimate");
    expect(readFileSync("src/create/portal-panels.tsx", "utf8")).toContain("Send feedback");
    expect(readFileSync("src/create/client-workspace.tsx", "utf8")).toContain("You'll pay on the next step.");
    expect(readFileSync("src/team/admin-project/AdminProject.tsx", "utf8")).toContain("Payment opens after approval");
    expect(readFileSync("src/create/workspace-phase1.css", "utf8")).toContain("-webkit-text-fill-color: #231F20");
  });

  it("keeps sample preview media off live project pages", () => {
    const page = readFileSync("src/create/client-workspace.tsx", "utf8");
    expect(page).toContain("preview && !blank ? previewModel().files");
    expect(page).toContain("{preview ? <DeliverablePanel empty={blank} /> : <LiveDeliverables");
    expect(page).not.toContain("DEMO_DELIVERABLE");
    const live = readFileSync("src/create/portal-panels.tsx", "utf8");
    const liveFn = live.slice(live.indexOf("export function LiveDeliverables"), live.indexOf("export function DeliverablePanel"));
    expect(liveFn).not.toContain("DEMO_DELIVERABLE");
    expect(liveFn).not.toContain("cozal-holy-water");
    expect(readFileSync("src/team/admin-project/AdminProject.tsx", "utf8")).toContain("preview ? ADMIN_PREVIEW_FILES");
    expect(readFileSync("docs/apply_client_workspace_phase1.sql", "utf8")).toContain("rz_mark_messages_read");
    expect(readFileSync("src/create/ClientMoodBoard.tsx", "utf8")).toContain("removedBoardIds");
    expect(readFileSync("src/create/client-workspace.tsx", "utf8")).toContain("ClientMoodBoard");
    expect(readFileSync("src/create/client-workspace.tsx", "utf8")).not.toContain("LiquidBoard");
    expect(readFileSync("src/create/WorkspaceChat.tsx", "utf8")).toContain("Share board");
    expect(readFileSync("src/create/WorkspaceChat.tsx", "utf8")).toContain("rz-attach-menu");
  });
});

describe("empty overview and cron auth", () => {
  it("keeps the empty plan sentence in the progress card and hides the client Continue strip", () => {
    const dash = readFileSync("src/create/ProjectDashboard.tsx", "utf8");
    const page = readFileSync("src/create/client-workspace.tsx", "utf8");
    expect(dash).toContain("Your plan shows here once the stages are posted.");
    expect(dash).not.toContain("Plan not posted");
    expect(page).not.toContain("The plan appears here when Rhozeland publishes the stages.");
    expect(page).not.toContain("TakeToRhozeOS");
    expect(page).toContain("cover={blank ? null");
  });

  it("accepts a matching cron secret and rejects blank secrets", () => {
    expect(cronRequestAllowed({ secretHeader: "cron-secret", expectedSecret: "cron-secret", authorization: "", serviceRole: "" })).toBe(true);
    expect(cronRequestAllowed({ secretHeader: "", expectedSecret: "", authorization: "", serviceRole: "" })).toBe(false);
    expect(cronRequestAllowed({ secretHeader: "cron-secret", expectedSecret: "", authorization: "", serviceRole: "" })).toBe(false);
    expect(cronRequestAllowed({ secretHeader: "wrong", expectedSecret: "cron-secret", authorization: "", serviceRole: "service" })).toBe(false);
    expect(cronRequestAllowed({ secretHeader: null, expectedSecret: "cron-secret", authorization: "Bearer service", serviceRole: "service" })).toBe(true);
    const sql = readFileSync("docs/apply_workspace_cron_and_file_kinds.sql", "utf8");
    expect(sql).toContain("workspace_cron_secret");
    expect(sql).toContain("x-cron-secret");
    expect(sql).toContain("'folder', 'drive'");
    expect(sql).not.toMatch(/WORKSPACE_CRON_SECRET\s*=/);
    // 0075 and 0076 stay free for PR #91. This kind check lives in 0077.
    expect(sql).toContain("drizzle/migrations/0077_workspace_cron_and_file_kinds.sql");
    expect(readFileSync("drizzle/migrations/0077_workspace_cron_and_file_kinds.sql", "utf8")).toContain("'folder', 'drive'");
  });

  it("checks the vault cron secret when the edge env secret is stale", async () => {
    const calls: { fn: string; candidate: string }[] = [];
    const admin = {
      rpc: async (fn: string, args: { candidate: string }) => {
        calls.push({ fn, candidate: args.candidate });
        return { data: args.candidate === "vault-secret", error: null };
      },
    };
    // A blank header never asks the database.
    expect(await cronVaultAllowed(admin, "")).toBe(false);
    expect(await cronVaultAllowed(admin, "   ")).toBe(false);
    expect(await cronVaultAllowed(admin, null)).toBe(false);
    expect(calls).toHaveLength(0);
    expect(await cronVaultAllowed(admin, "vault-secret")).toBe(true);
    expect(await cronVaultAllowed(admin, "old-edge-secret")).toBe(false);
    expect(calls).toEqual([
      { fn: "rz_check_cron_secret", candidate: "vault-secret" },
      { fn: "rz_check_cron_secret", candidate: "old-edge-secret" },
    ]);
    const sql = readFileSync("docs/apply_workspace_cron_vault_check.sql", "utf8");
    expect(sql).toContain("rz_check_cron_secret");
    expect(sql).toContain("security definer");
    expect(sql).toContain("workspace_cron_secret");
    expect(sql).toContain("revoke all on function public.rz_check_cron_secret(text) from public, anon, authenticated");
    expect(sql).toContain("grant execute on function public.rz_check_cron_secret(text) to service_role");
    expect(sql).toContain("v_got = ''");
    expect(sql).not.toMatch(/WORKSPACE_CRON_SECRET\s*=/);
    expect(readFileSync("drizzle/migrations/0078_workspace_cron_vault_check.sql", "utf8")).toContain("rz_check_cron_secret");
    expect(readFileSync("supabase/functions/google-drive-sync/index.ts", "utf8")).toContain("cronVaultAllowed");
    expect(readFileSync("supabase/functions/deadline-reminder-cron/index.ts", "utf8")).toContain("cronVaultAllowed");
  });
});
