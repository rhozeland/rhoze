import { describe, expect, it } from "vitest";
import { filterCurrentTeamMembers, filterPayrollRunPeople, isPayableFormerEmployee, isPayrollTeamRole } from "../teamPayroll";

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

  it("keeps a former employee payable after the team role is gone", () => {
    expect(isPayableFormerEmployee({ employment_status: "former" }, { worker_type: "employee" })).toBe(true);
    expect(isPayableFormerEmployee({ employment_status: "former" }, { worker_type: "contractor" })).toBe(false);
    expect(isPayableFormerEmployee({ employment_status: "active" }, { worker_type: "employee" })).toBe(false);
  });

  it("keeps vacation-only former employees on the run and hides community contractors", () => {
    const rows = [
      { user_id: "team-alex" },
      { user_id: "former-casey" },
      { user_id: "community-riley" },
    ];
    expect(filterPayrollRunPeople(rows, ["team-alex"], ["former-casey"]).map((row) => row.user_id)).toEqual(["team-alex", "former-casey"]);
  });
});
