// AI help for timesheets. The model only proposes; the person edits and submits.
// If the edge function is missing, slow, or the key is unset, local checks still run
// and submission is never stuck waiting on AI.
import { supabase } from "@/integrations/supabase/client";
import { flagTimesheet, localAssistDraft, type TimesheetEntryLike, type TimesheetFlag, type TimesheetWrapUp } from "./timesheetStandard";
import { improveEntryLocal } from "./timesheetQuality";

export type AssistMode = "draft_entries" | "wrap_up" | "clearer" | "flags" | "improve_entry";

export type AssistResult = {
  source: "ai" | "local";
  entries?: string[];
  wrap?: TimesheetWrapUp;
  wording?: string;
  flags?: TimesheetFlag[];
  error?: string;
};

const ASSIST_TIMEOUT_MS = 6000;

export async function requestTimesheetAssist(input: {
  mode: AssistMode;
  text?: string;
  entries: TimesheetEntryLike[];
  wrap?: TimesheetWrapUp;
  tasks: { title: string; done?: boolean }[];
  objectives: { title: string }[];
  deliverables: { title: string }[];
}): Promise<AssistResult> {
  const local = localAssistDraft(input);
  const fallback: AssistResult = {
    source: "local",
    ...local,
    wording: improveEntryLocal(input.text),
  };
  try {
    const invoke = supabase.functions.invoke("timesheet-assist", {
      body: {
        mode: input.mode,
        text: input.text || "",
        // Hours and wording only. Pay rates never leave the payroll path.
        entries: input.entries.map((e) => ({
          deliverable: e.deliverable,
          hours: e.hours,
          entry_kind: e.entry_kind,
          proof_url: e.proof_url,
          drive_url: e.drive_url,
          start_time: e.start_time,
          end_time: e.end_time,
        })),
        wrap: input.wrap || {},
        tasks: input.tasks.slice(0, 12),
        objectives: input.objectives.slice(0, 8),
        deliverables: input.deliverables.slice(0, 8),
      },
    });
    const timed = await Promise.race([
      invoke,
      new Promise<{ data: null; error: { message: string } }>((resolve) => {
        setTimeout(() => resolve({ data: null, error: { message: "AI assist timed out." } }), ASSIST_TIMEOUT_MS);
      }),
    ]);
    const { data, error } = timed;
    if (error || !data || data.error) {
      return { ...fallback, error: data?.error || error?.message };
    }
    const wording = typeof data.wording === "string" && data.wording.trim()
      ? data.wording.trim()
      : improveEntryLocal(input.text);
    return {
      source: "ai",
      entries: data.entries || local.entries,
      wrap: data.wrap || local.wrap,
      wording,
      flags: data.flags || flagTimesheet(input.entries),
    };
  } catch (e: any) {
    return { ...fallback, error: e?.message };
  }
}
