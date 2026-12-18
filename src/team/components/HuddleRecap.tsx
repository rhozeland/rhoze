// After a huddle, an admin writes the notes and one action per person, then emails the recap.
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "@/hooks/use-toast";

type Person = { id: string; display_name: string | null; email: string | null };
type Release = { id: string; title: string | null };

const QUADS = [
  { id: "do", label: "Do" },
  { id: "schedule", label: "Schedule" },
  { id: "delegate", label: "Delegate" },
  { id: "backlog", label: "Backlog" },
] as const;

type Quad = (typeof QUADS)[number]["id"];
type Draft = { key: string; personId: string; title: string; quadrant: Quad; due: string; releaseId: string };

const flags = (quadrant: Quad) => ({
  urgent: quadrant === "do" || quadrant === "delegate",
  important: quadrant === "do" || quadrant === "schedule",
});

export default function HuddleRecap({
  open, onOpenChange, people, releases,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  people: Person[];
  releases: Release[];
}) {
  const qc = useQueryClient();
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<Draft[]>([]);
  const [busy, setBusy] = useState(false);

  const add = (personId: string) => {
    setItems((list) => [...list, { key: crypto.randomUUID(), personId, title: "", quadrant: "do", due: "", releaseId: "" }]);
  };
  const patch = (key: string, next: Partial<Draft>) => {
    setItems((list) => list.map((item) => (item.key === key ? { ...item, ...next } : item)));
  };

  const send = async () => {
    setBusy(true);
    try {
      const payload = items
        .filter((item) => item.title.trim())
        .map((item) => ({
          person_id: item.personId,
          title: item.title.trim(),
          ...flags(item.quadrant),
          due_date: item.due,
          release_id: item.releaseId,
        }));
      const { data: huddleId, error } = await supabase.rpc("rz_save_huddle", {
        p_title: "Huddle recap",
        p_notes: notes.trim(),
        p_items: payload,
      });
      if (error) throw error;
      const { error: mailError } = await supabase.functions.invoke("send-huddle-recap", { body: { huddleId } });
      if (mailError) throw mailError;
      toast({ title: "Recap sent", description: "Each action is on that person's matrix, and the email is on its way." });
      setNotes("");
      setItems([]);
      onOpenChange(false);
      qc.invalidateQueries({ queryKey: ["priority-tasks"] });
    } catch (e) {
      toast({ title: "Couldn't send the recap", description: (e as Error).message, variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto bg-[#F4F6F7] text-[#231F20] sm:max-w-2xl dark:bg-[#231F20] dark:text-[#F4F6F7]">
        <DialogHeader>
          <DialogTitle>Huddle recap</DialogTitle>
        </DialogHeader>
        <label className="block text-xs font-medium uppercase tracking-wide">Notes</label>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={4}
          placeholder="What the room decided"
          className="mt-1 w-full rounded-md border border-[#231F20]/20 bg-white px-3 py-2 text-sm text-[#231F20] dark:border-[#F4F6F7]/25 dark:bg-[#231F20] dark:text-[#F4F6F7]"
        />
        <div className="mt-4 space-y-4">
          {people.map((person) => {
            const mine = items.filter((item) => item.personId === person.id);
            return (
              <section key={person.id} className="rounded-md border border-[#231F20]/15 p-3 dark:border-[#F4F6F7]/20">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold">{person.display_name || person.email || "Teammate"}</h3>
                  <button type="button" className="text-xs underline" onClick={() => add(person.id)}>Add action</button>
                </div>
                {mine.length === 0 && <p className="text-xs opacity-70">No actions yet.</p>}
                {mine.map((item) => (
                  <div key={item.key} className="mt-2 grid gap-2 sm:grid-cols-4">
                    <input
                      value={item.title}
                      onChange={(e) => patch(item.key, { title: e.target.value })}
                      placeholder="Action"
                      className="rounded-md border border-[#231F20]/20 bg-white px-2 py-1.5 text-sm sm:col-span-2 dark:border-[#F4F6F7]/25 dark:bg-transparent"
                    />
                    <select
                      value={item.quadrant}
                      onChange={(e) => patch(item.key, { quadrant: e.target.value as Quad })}
                      className="rounded-md border border-[#231F20]/20 bg-white px-2 py-1.5 text-sm dark:border-[#F4F6F7]/25 dark:bg-[#231F20]"
                    >
                      {QUADS.map((quad) => <option key={quad.id} value={quad.id}>{quad.label}</option>)}
                    </select>
                    <input
                      type="date"
                      value={item.due}
                      onChange={(e) => patch(item.key, { due: e.target.value })}
                      className="rounded-md border border-[#231F20]/20 bg-white px-2 py-1.5 text-sm dark:border-[#F4F6F7]/25 dark:bg-[#231F20]"
                    />
                    <select
                      value={item.releaseId}
                      onChange={(e) => patch(item.key, { releaseId: e.target.value })}
                      className="rounded-md border border-[#231F20]/20 bg-white px-2 py-1.5 text-sm sm:col-span-4 dark:border-[#F4F6F7]/25 dark:bg-[#231F20]"
                    >
                      <option value="">No project</option>
                      {releases.map((release) => <option key={release.id} value={release.id}>{release.title || "Untitled project"}</option>)}
                    </select>
                  </div>
                ))}
              </section>
            );
          })}
        </div>
        <Button
          className="rhoze-gradient mt-4 text-[#231F20] hover:brightness-[1.03]"
          disabled={busy}
          onClick={send}
        >
          {busy ? "Sending…" : "Send branded recap"}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
