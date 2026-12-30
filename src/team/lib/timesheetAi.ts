// AI help for timesheets. The model only proposes; the person edits and submits.
// If the edge function is missing or the key is unset, localAssistDraft still fills the form.
import { supabase } from "@/integrations/supabase/client";
import { flagTimesheet, localAssistDraft, type TimesheetEntryLike, type TimesheetFlag, type TimesheetWrapUp } from "./timesheetStandard";

export type AssistMode = "draft_entries" | "wrap_up" | "clearer" | "flags";

export type AssistResult = {
  source: "ai" | "local";
  entries?: string[];
  wrap?: TimesheetWrapUp;
  wording?: string;
  flags?: TimesheetFlag[];
  error?: string;
};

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
  try {
    const { data, error } = await supabase.functions.invoke("timesheet-assist", {
      body: {
        mode: input.mode,
        text: input.text || "",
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
    if (error || !data || data.error) {
      return { source: "local", ...local, wording: clearerLocal(input.text), error: data?.error || error?.message };
    }
    return {
      source: "ai",
      entries: data.entries || local.entries,
      wrap: data.wrap || local.wrap,
      wording: data.wording || clearerLocal(input.text),
      flags: data.flags || flagTimesheet(input.entries),
    };
  } catch (e: any) {
    return { source: "local", ...local, wording: clearerLocal(input.text), error: e?.message };
  }
}

function clearerLocal(text?: string) {
  const value = (text || "").trim();
  if (!value) return "";
  if (/[.!?]$/.test(value) && value.length >= 12) return value;
  return `${value.replace(/\.*$/, "")}.`;
}
