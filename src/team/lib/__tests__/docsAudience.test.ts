import { describe, expect, it } from "vitest";
import { docIsReadable, docOnShelf, normalizeDocAudience, type ShelfDoc } from "../docsAudience";

// Production shelf on 29 Dec 2026: 12 docs, none marked audience all.
const productionDocs: Array<ShelfDoc & { id: string }> = [
  ...Array.from({ length: 5 }, (_, i) => ({ id: `admin-${i}`, audience: "admin", department: null, target_user_id: null })),
  ...Array.from({ length: 5 }, (_, i) => ({ id: `hr-${i}`, audience: "department", department: "hr", target_user_id: null })),
  { id: "ops-1", audience: "department", department: "operations", target_user_id: null },
  { id: "personal-1", audience: "user", department: null, target_user_id: "owner-1" },
];

const owner = { id: "owner-1", isAdmin: true, department: "operations" };
const opsEmployee = { id: "ops-2", isAdmin: false, department: "operations" };

describe("normalizeDocAudience", () => {
  it("keeps the four portal audiences", () => {
    expect(normalizeDocAudience("all")).toBe("all");
    expect(normalizeDocAudience("department")).toBe("department");
    expect(normalizeDocAudience("user")).toBe("user");
    expect(normalizeDocAudience("admin")).toBe("admin");
  });
});

describe("production docs shelves", () => {
  it("opens on every doc the owner can already read", () => {
    const readable = productionDocs.filter((doc) => docOnShelf(doc, "readable", owner));
    expect(readable).toHaveLength(12);
  });

  it("keeps My Team empty when no doc is audience all", () => {
    expect(productionDocs.filter((doc) => docOnShelf(doc, "team", owner))).toHaveLength(0);
  });

  it("still lists admin, department, and personal docs on their own tabs", () => {
    expect(productionDocs.filter((doc) => docOnShelf(doc, "admin", owner))).toHaveLength(5);
    expect(productionDocs.filter((doc) => docOnShelf(doc, "department", owner)).map((doc) => doc.id)).toEqual(["ops-1"]);
    expect(productionDocs.filter((doc) => docOnShelf(doc, "mine", owner)).map((doc) => doc.id)).toEqual(["personal-1"]);
  });

  it("puts every owner-readable doc on at least one shelf", () => {
    for (const doc of productionDocs) {
      const shelves = (["readable", "mine", "department", "team", "admin"] as const).filter((shelf) => docOnShelf(doc, shelf, owner));
      expect(shelves.length, doc.id).toBeGreaterThan(0);
    }
  });

  it("does not widen access for an operations employee", () => {
    expect(productionDocs.filter((doc) => docIsReadable(doc, opsEmployee)).map((doc) => doc.id)).toEqual(["ops-1"]);
    expect(productionDocs.filter((doc) => docOnShelf(doc, "readable", opsEmployee)).map((doc) => doc.id)).toEqual(["ops-1"]);
    expect(productionDocs.filter((doc) => docOnShelf(doc, "admin", opsEmployee))).toHaveLength(0);
  });
});
