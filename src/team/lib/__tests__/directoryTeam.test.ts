import { describe, expect, it } from "vitest";
import { filterCurrentTeamMembers } from "../teamPayroll";

describe("directory team cards", () => {
  it("shows only profiles that currently have a team role", () => {
    const profiles = [
      { id: "team-alex", display_name: "Alex Rivera" },
      { id: "community-riley", display_name: "riley.chen@example.test" },
      { id: "client-morgan", display_name: "Morgan Ellis" },
    ];
    expect(filterCurrentTeamMembers(profiles, ["team-alex"]).map((row) => row.id)).toEqual(["team-alex"]);
  });
});
