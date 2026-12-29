import { describe, it, expect } from "vitest";
import { isVacationOnlyStub, vacationOnlyAmountCents, isFormerEmployee } from "../vacationOnlyPay";

describe("vacation-only pay helpers", () => {
  it("reads a vacation-only stub from breakdown JSON", () => {
    const stub = { vacation_cents: 15000, breakdown: { vacation_only: true } };
    expect(isVacationOnlyStub(stub)).toBe(true);
    expect(vacationOnlyAmountCents(stub)).toBe(15000);
  });
  it("does not treat a regular stub as vacation-only", () => {
    expect(isVacationOnlyStub({ breakdown: { hourly_lines: [] } })).toBe(false);
    expect(vacationOnlyAmountCents({ vacation_cents: 2520, breakdown: {} })).toBe(0);
  });
  it("recognises a former employee without needing a new end date", () => {
    expect(isFormerEmployee({ employment_status: "former" })).toBe(true);
    expect(isFormerEmployee({ employment_status: "active" })).toBe(false);
  });
});
