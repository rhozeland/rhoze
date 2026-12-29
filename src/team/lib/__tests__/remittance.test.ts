import { describe, it, expect } from "vitest";
import { remittanceTotals, remittanceDueDate, remittanceStatus } from "../remittance";
import { buildT4, t4Csv } from "../t4";
import { TAX_YEARS } from "../taxYears";

const stub = (o: Partial<any> = {}) => ({ user_id: "a", worker_type: "employee", province: "ON", gross_cents: 200000, cpp_cents: 11099, cpp2_cents: 0, ei_cents: 3260, fed_tax_cents: 16323, prov_tax_cents: 9160, employer_cpp_cents: 11099, employer_ei_cents: 4564, pay_date: "2026-11-13", ...o });

describe("remittance", () => {
  it("adds employee + employer CPP and EI plus income tax", () => {
    expect(remittanceTotals([stub()]).remittance_cents).toBe(11099 + 11099 + 3260 + 4564 + 16323 + 9160);
  });
  it("ignores contractors", () => {
    expect(remittanceTotals([stub({ worker_type: "contractor" })]).remittance_cents).toBe(0);
  });
  it("is due the 15th of the following month", () => {
    expect(remittanceDueDate("2026-11")).toBe("2026-12-15");
    expect(remittanceDueDate("2026-12")).toBe("2027-01-15");
  });
});

describe("remittance status", () => {
  const paid = { month: "2026-11", remitted_on: "2026-12-10", amount_cents: 55505 };
  it("is Unremitted up to and including the due date", () => {
    expect(remittanceStatus("2026-11", null, "2026-12-01")).toBe("unremitted");
    expect(remittanceStatus("2026-11", null, "2026-12-15")).toBe("unremitted");
  });
  it("is Overdue after the 15th of the following month when nothing is recorded", () => {
    expect(remittanceStatus("2026-11", null, "2026-12-16")).toBe("overdue");
  });
  it("is Remitted once a payment is recorded, even after the due date", () => {
    expect(remittanceStatus("2026-11", paid, "2026-12-20")).toBe("remitted");
  });
});

describe("T4 export", () => {
  const people = new Map([["a", { name: "Ada Employee", sin_last4: "1234" }], ["b", { name: "Bo Employee", sin_last4: null }], ["c", { name: "Cy Contractor", sin_last4: "9999" }]]);
  const stubs = [stub(), stub({ pay_date: "2026-11-27" }), stub({ user_id: "b", gross_cents: 9_000_000, cpp_cents: 423045, cpp2_cents: 41600, ei_cents: 112307, employer_cpp_cents: 464645, employer_ei_cents: 157230 }), stub({ user_id: "c", worker_type: "contractor", cpp_cents: 0, ei_cents: 0 })];
  const { slips, summary } = buildT4(stubs, people, TAX_YEARS[2026]);

  it("lists employees only", () => {
    expect(slips.map((s) => s.name)).toEqual(["Ada Employee", "Bo Employee"]);
    expect(summary.slips).toBe(2);
  });
  it("totals each box per employee", () => {
    expect(slips[0]).toMatchObject({ box10_province: "ON", box14_income_cents: 400000, box16_cpp_cents: 22198, box16a_cpp2_cents: 0, box18_ei_cents: 6520, box22_tax_cents: 50966, box24_ei_insurable_cents: 400000, box26_cpp_pensionable_cents: 400000 });
  });
  it("caps insurable and pensionable earnings at the 2026 maximums", () => {
    expect(slips[1].box24_ei_insurable_cents).toBe(6_890_000);
    expect(slips[1].box26_cpp_pensionable_cents).toBe(7_460_000);
  });
  it("shows only the stored last 4 SIN digits and never invents one", () => {
    expect(slips[0].box12_sin_last4).toBe("1234");
    expect(slips[1].box12_sin_last4).toBe("");
  });
  it("adds employer CPP and EI to the summary and names the employer in the CSV", () => {
    expect(summary.employer_cpp_cents).toBe(11099 * 2 + 464645);
    expect(summary.employer_ei_cents).toBe(4564 * 2 + 157230);
    const csv = t4Csv(2026, { legal_name: "RHOZELAND MANIFESTO DESIGN INC.", cra_payroll_account: "702481730RP0001" }, slips, summary);
    expect(csv).toContain("RHOZELAND MANIFESTO DESIGN INC.");
    expect(csv).toContain("702481730RP0001");
    expect(csv).not.toContain("Cy Contractor");
    expect(csv).toContain("Number of T4 slips,2");
  });
});

describe("T4 export 2027", () => {
  it("caps insurable and pensionable earnings at the 2027 maximums", () => {
    const people = new Map([["b", { name: "Bo Employee", sin_last4: null }]]);
    const stubs = [stub({ user_id: "b", gross_cents: 9_000_000, cpp_cents: 420900, cpp2_cents: 42800, ei_cents: 116112, employer_cpp_cents: 463700, employer_ei_cents: 162557, pay_date: "2027-11-12" })];
    const { slips } = buildT4(stubs, people, TAX_YEARS[2027]);
    expect(slips[0].box24_ei_insurable_cents).toBe(7_080_000);
    expect(slips[0].box26_cpp_pensionable_cents).toBe(7_670_000);
  });
  it("still caps 2026 slips at the 2026 maximums", () => {
    const people = new Map([["b", { name: "Bo Employee", sin_last4: null }]]);
    const stubs = [stub({ user_id: "b", gross_cents: 9_000_000, cpp_cents: 423045, cpp2_cents: 41600, ei_cents: 112307 })];
    const { slips } = buildT4(stubs, people, TAX_YEARS[2026]);
    expect(slips[0].box24_ei_insurable_cents).toBe(6_890_000);
    expect(slips[0].box26_cpp_pensionable_cents).toBe(7_460_000);
  });
  it("keeps the CRA due date in January 2027 for December 2026 pay", () => {
    expect(remittanceDueDate("2026-12")).toBe("2027-01-15");
    expect(remittanceDueDate("2027-01")).toBe("2027-02-15");
  });
});
