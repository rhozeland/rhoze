// Shows timesheet feedback marked to carry into the next huddle.
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { previewFeedback } from "../lib/timesheetPreview";

export default function TimesheetHuddleNotes({ preview, userId }: { preview?: boolean; userId?: string }) {
  const { data } = useQuery({
    queryKey: ["timesheet_huddle_notes", userId],
    enabled: !preview && !!userId,
    queryFn: async () => {
      const { data: sheets } = await supabase.from("timesheets").select("id").eq("user_id", userId!).order("updated_at", { ascending: false }).limit(4);
      const ids = (sheets ?? []).map((s) => s.id);
      if (!ids.length) return [];
      const { data: notes, error } = await (supabase as any)
        .from("timesheet_feedback")
        .select("id, body, created_at, carry_to_huddle")
        .in("timesheet_id", ids)
        .eq("carry_to_huddle", true)
        .order("created_at", { ascending: false })
        .limit(3);
      if (error) return [];
      return notes ?? [];
    },
  });
  const notes = preview ? previewFeedback.filter((n) => n.carry_to_huddle) : (data ?? []);
  if (!notes.length) return null;
  return (
    <section className="rounded-lg border border-border bg-card p-3 space-y-1" aria-label="Timesheet notes for this huddle">
      <h2 className="text-sm font-semibold">From the last timesheet review</h2>
      {notes.map((note: any) => (
        <p key={note.id} className="text-sm text-muted-foreground">{note.body}</p>
      ))}
    </section>
  );
}
