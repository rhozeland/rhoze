import { describe, expect, it } from "vitest";
import { canCreateInvoice, driveRequest, existingInvoiceAction, fileMark, formatCad, invoiceCopy, invoiceLabel, isClientProject, isUpfrontKind } from "./client-access";

describe("client project access", () => {
  it("shows /start briefs even when older rows were stored as creator drafts", () => {
    expect(isClientProject({ id: "1", kind: "client", status: "draft" })).toBe(true);
    expect(isClientProject({ id: "2", kind: "creator", status: "draft", answers: { flow: "designlab" } })).toBe(true);
    expect(isClientProject({ id: "3", kind: "creator", status: "draft", client_status: "brief" })).toBe(false);
    expect(isClientProject({ id: "4", kind: "client", status: "archived" })).toBe(false);
  });

  it("labels the 100 percent upfront invoice in CAD words", () => {
    expect(isUpfrontKind("deposit")).toBe(true);
    expect(isUpfrontKind("full_upfront")).toBe(true);
    expect(invoiceLabel("deposit")).toBe("Full payment");
    expect(invoiceLabel("full_upfront")).toBe("Full payment");
    expect(formatCad(250000)).toBe("CAD 2,500");
    expect(invoiceCopy("change_order")).toBe("Extra work, billed in CAD");
    expect(fileMark("reference")).toBe("Ref");
  });

  it("never forwards a folder or file id from the browser", () => {
    const body = driveRequest("rel-1", "list", { folderId: "abc", file_id: "xyz", q: "cut" });
    expect(body).toEqual({ release_id: "rel-1", action: "list", q: "cut" });
    expect(driveRequest("rel-1", "revoke", { row_id: "file-1", file_id: "drive-secret" })).toEqual({ release_id: "rel-1", action: "revoke", row_id: "file-1" });
    expect(JSON.stringify(body)).not.toContain("abc");
  });

  it("lets the team invoice, and lets the owner invoice only after accept", () => {
    expect(canCreateInvoice({ team: true, owner: false, proposalAccepted: false })).toBe(true);
    expect(canCreateInvoice({ team: false, owner: true, proposalAccepted: true })).toBe(true);
    expect(canCreateInvoice({ team: false, owner: true, proposalAccepted: false })).toBe(false);
    expect(canCreateInvoice({ team: false, owner: false, proposalAccepted: true })).toBe(false);
  });

  it("reuses a published Square invoice instead of creating another", () => {
    expect(existingInvoiceAction(null)).toBe("create");
    expect(existingInvoiceAction({ status: "unpaid" })).toBe("publish");
    expect(existingInvoiceAction({ square_invoice_id: "inv", public_url: "https://squareup.com/pay", status: "unpaid" })).toBe("reuse");
    expect(existingInvoiceAction({ status: "paid" })).toBe("paid");
  });
});
