import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { filterCurrentTeamMembers } from "../teamPayroll";

const migration = readFileSync("supabase/migrations/20261230070000_team_member_ids.sql", "utf8");
const drizzle = readFileSync("drizzle/migrations/0071_team_member_ids.sql", "utf8");
const helper = readFileSync("src/team/lib/teamPayroll.ts", "utf8");

describe("directory team cards", () => {
  it("shows only profiles that currently have a team role", () => {
    const profiles = [
      { id: "team-alex", display_name: "Alex Rivera" },
      { id: "community-riley", display_name: "riley.chen@example.test" },
      { id: "client-morgan", display_name: "Morgan Ellis" },
    ];
    expect(filterCurrentTeamMembers(profiles, ["team-alex"]).map((row) => row.id)).toEqual(["team-alex"]);
  });

  it("lets any team member list teammate ids without reading other people's roles", () => {
    expect(migration).toBe(drizzle);
    expect(migration).toContain("security definer");
    expect(migration).toContain("team only");
    expect(migration).toContain("role in ('admin', 'employee', 'marketing')");
    expect(migration).toContain("returns table (user_id uuid)");
    expect(migration).toContain("grant execute on function public.team_member_ids() to authenticated");
    expect(migration).toContain("revoke all on function public.team_member_ids() from public, anon");
    expect(migration).not.toContain("grant execute on function public.team_member_ids() to anon");
    expect(helper).toContain('rpc("team_member_ids")');
    expect(helper).not.toContain('from("user_roles")');
  });
});
