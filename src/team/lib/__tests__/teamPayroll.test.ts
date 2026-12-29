import { describe, expect, it } from "vitest";
import { filterCurrentTeamMembers, isPayrollTeamRole } from "../teamPayroll";

describe("payroll team membership", () => {
  it("treats admin, employee, and marketing as team roles", () => {
    expect(isPayrollTeamRole("admin")).toBe(true);
    expect(isPayrollTeamRole("employee")).toBe(true);
    expect(isPayrollTeamRole("marketing")).toBe(true);
  });

  it("leaves community accounts with only a client role off payroll", () => {
    expect(isPayrollTeamRole("client")).toBe(false);
    expect(isPayrollTeamRole(null)).toBe(false);
  });

  it("hides contractor payroll rows that have no team role", () => {
    const people = [
      { id: "team-alex", name: "Alex Rivera" },
      { id: "community-riley", name: "Riley Chen" },
    ];
    expect(filterCurrentTeamMembers(people, ["team-alex"]).map((row) => row.id)).toEqual(["team-alex"]);
  });
});
