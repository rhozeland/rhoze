import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { analysisOf, belongsTo, decisionList, developersReady, objectiveProgress, originLabel, personProgress, quadrantOf, recapGroups, recapPeople } from "../priorityMatrix";
import { previewObjectives } from "../matrixPreview";
import { previewPeople, previewTasks } from "../matrixPreview";
import { nextRqaStandard, rqaNumberLabel, rqaStandard, RQA_STANDARDS } from "../rqaStandards";

const migration = readFileSync("supabase/migrations/20261229120000_priority_matrix_huddle.sql", "utf8");
const detailMigration = readFileSync("supabase/migrations/20261229180000_huddle_detail_decisions.sql", "utf8");
const summaryMigration = readFileSync("supabase/migrations/20261229190000_huddle_summary_groups.sql", "utf8");
const objectiveMigration = readFileSync("supabase/migrations/20261229200000_huddle_objectives_meetings.sql", "utf8");
const rqaMigration = readFileSync("supabase/migrations/20261229210000_huddle_rqa_standard.sql", "utf8");

describe("priority matrix helpers", () => {
  it("places a card in the matching quadrant", () => {
    expect(quadrantOf({ urgent: true, important: true })).toBe("do");
    expect(quadrantOf({ urgent: false, important: true })).toBe("schedule");
    expect(quadrantOf({ urgent: true, important: false })).toBe("delegate");
    expect(quadrantOf({ urgent: false, important: false })).toBe("backlog");
  });

  it("keeps a personal card on the assignee board", () => {
    expect(belongsTo({
      id: "1", owner_id: "a", title: "Call", urgent: true, important: true, done: false,
      due_date: null, assigned_to: "b", assigned_by: "a", scope: "personal", department: null,
      release_id: null, created_at: "2026-12-28",
    }, "b")).toBe(true);
  });

  it("labels new and carried huddle work", () => {
    expect(originLabel("new")).toBe("New");
    expect(originLabel("carried", "Dec 14")).toBe("Carried from Dec 14");
  });

  it("reads decisions as a list", () => {
    expect(decisionList(["One", "Two"])).toEqual(["One", "Two"]);
    expect(decisionList('["One","Two"]')).toEqual(["One", "Two"]);
  });

  it("includes roster members who only have carried-over open work", () => {
    const people = recapPeople(previewPeople, previewTasks);
    expect(people.map((person) => person.display_name)).toContain("Madiha");
    expect(previewTasks.filter((task) => task.owner_id === "8aa9d955-acb7-4588-894b-124ace3fe6eb")).toHaveLength(16);
  });

  it("counts progress from board rows only", () => {
    const stats = personProgress(previewTasks, "0031edd3-b357-430a-9304-bd1c74b74a48", "2026-12-28T22:30:00Z", "2026-12-29");
    expect(stats.open).toBe(5);
    expect(stats.carried).toBe(5);
    expect(stats.done).toBe(0);
  });

  it("reads analysis lists without inventing scores", () => {
    expect(analysisOf({ themes: ["Brand"], risks: [], next: ["Open mics"] }).themes).toEqual(["Brand"]);
    expect(analysisOf(null).next).toEqual([]);
  });

  it("groups a recap by priority and hides an empty developers group", () => {
    const groups = recapGroups(previewTasks, "8aa9d955-acb7-4588-894b-124ace3fe6eb");
    expect(groups.map((group) => group.label)).toEqual(["Do", "Schedule", "Backlog"]);
    expect(groups.every((group) => group.items.every((task) => !task.done))).toBe(true);
    expect(developersReady(0, 0)).toBe(false);
    expect(developersReady(1, 0)).toBe(true);
  });

  it("rotates the 12 RQA standards and wraps after the last one", () => {
    expect(RQA_STANDARDS).toHaveLength(12);
    expect(rqaStandard(1)?.title).toBe("The 1-Hour Hello");
    expect(rqaNumberLabel(1)).toBe("01 of 12");
    expect(nextRqaStandard(1)).toBe(2);
    expect(nextRqaStandard(12)).toBe(1);
    expect(rqaStandard(null)).toBeNull();
  });

  it("counts objective progress from linked tasks", () => {
    const leading = previewObjectives.find((row) => row.is_leading);
    expect(leading?.owner_id).toBe("8aa9d955-acb7-4588-894b-124ace3fe6eb");
    const stats = objectiveProgress(previewTasks, leading!.id);
    expect(stats.total).toBeGreaterThan(0);
    expect(stats.done + stats.open).toBe(stats.total);
  });
});

describe("huddle migration", () => {
  it("seeds the huddle roster and keeps save separate from send", () => {
    expect(migration).toContain("create table if not exists public.huddle_roster");
    expect(migration).toContain("f977d22a-5f02-420d-8b78-669130029a4a");
    expect(migration).toContain("8aa9d955-acb7-4588-894b-124ace3fe6eb");
    expect(migration).toContain("381a1685-94fb-4168-b30a-d0b12bc59437");
    expect(migration).toContain("0031edd3-b357-430a-9304-bd1c74b74a48");
    expect(migration).toContain("rz_save_huddle_from_notes");
    expect(migration).toContain("source_doc_id");
    expect(migration).toContain("rz_send_huddle_recap");
    expect(migration).toContain("email_queue_service_role_key");
    expect(migration).toContain("service role only");
    expect(migration).toContain("This never emails anyone");
    expect(migration).not.toContain("functions.invoke");
    expect(migration).not.toMatch(/rz_write_huddle[\s\S]{0,400}rz_send_huddle_recap/);
    expect(detailMigration).toContain("carried_from");
    expect(detailMigration).toContain("decision_items");
    expect(detailMigration).toContain("detail text");
    expect(summaryMigration).toContain("p_summary text default null");
    expect(summaryMigration).toContain("developers");
    expect(summaryMigration).toContain("drop function if exists public.rz_save_huddle_from_notes(text, text, timestamptz, text, text, jsonb)");
    expect(objectiveMigration).toContain("rz_save_objectives");
    expect(objectiveMigration).toContain("is_leading boolean");
    expect(objectiveMigration).not.toMatch(/\n  leading boolean/);
    expect(objectiveMigration).toContain("rz_save_meeting_tasks");
    expect(objectiveMigration).toContain("quadrant_manual");
    expect(objectiveMigration).not.toContain("q1-2027-event-waitlist");
    expect(rqaMigration).toContain("rqa_standard");
    expect(rqaMigration).toContain("p_rqa_standard integer default null");
    expect(rqaMigration).toContain("2b081afa-26ab-4039-9871-d08510fc7e41");
    expect(rqaMigration).toContain("v_group = 'team'");
    expect(rqaMigration).not.toContain("functions.invoke");
  });
});
