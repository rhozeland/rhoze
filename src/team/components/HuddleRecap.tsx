// Save a huddle onto each person's board. Sending the recap is a separate step, so a save never emails anyone.
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "@/hooks/use-toast";
import { personName, type MatrixPerson, type QuadKey } from "../lib/priorityMatrix";

type Release = { id: string; title: string | null };

const QUADS = [
  { id: "do", label: "Do" },
  { id: "schedule", label: "Schedule" },
  { id: "delegate", label: "Delegate" },
  { id: "backlog", label: "Backlog" },
] as const;

type Draft = { key: string; personId: string; title: string; quadrant: QuadKey; due: string; releaseId: string };

const flags = (quadrant: QuadKey) => ({
  urgent: quadrant === "do" || quadrant === "delegate",
  important: quadrant === "do" || quadrant === "schedule",
});

export default function HuddleRecap({
  open, onOpenChange, people, releases, preview, latestHuddleId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  people: MatrixPerson[];
  releases: Release[];
  preview?: boolean;
  latestHuddleId: string | null;
}) {
  const qc = useQueryClient();
  const [decisions, setDecisions] = useState("");
  const [notesUrl, setNotesUrl] = useState("");
  const [items, setItems] = useState<Draft[]>([]);
  const [busy, setBusy] = useState(false);
  const [savedId, setSavedId] = useState<string | null>(latestHuddleId);

  const add = (personId: string) => {
    setItems((list) => [...list, { key: crypto.randomUUID(), personId, title: "", quadrant: "do", due: "", releaseId: "" }]);
  };
  const patch = (key: string, next: Partial<Draft>) => {
    setItems((list) => list.map((item) => (item.key === key ? { ...item, ...next } : item)));
  };

  const save = async () => {
    if (preview) {
      toast({ title: "Preview only", description: "This sample board does not save a huddle." });
      return;
    }
    setBusy(true);
    try {
      const payload = items
        .filter((item) => item.title.trim())
        .map((item) => ({
          person_id: item.personId,
          title: item.title.trim(),
          quadrant: item.quadrant,
          ...flags(item.quadrant),
          due_date: item.due,
          release_id: item.releaseId,
        }));
      const decisionItems = decisions.split(/\n+/).map((line) => line.trim()).filter(Boolean);
      const { data: huddleId, error } = await supabase.rpc("rz_save_huddle_portal", {
        p_title: "Huddle recap",
        p_decisions: JSON.stringify(decisionItems),
        p_notes_url: notesUrl.trim(),
        p_items: payload,
      });
      if (error) throw error;
      setSavedId(huddleId);
      toast({ title: "Huddle saved", description: "Each action is on that person's board. No email went out." });
      qc.invalidateQueries({ queryKey: ["priority-tasks"] });
      qc.invalidateQueries({ queryKey: ["latest-huddle"] });
    } catch (e) {
      toast({ title: "Couldn't save the huddle", description: (e as Error).message, variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  const send = async () => {
    if (preview) {
      toast({ title: "Preview only", description: "This sample board does not send email." });
      return;
    }
    const huddleId = savedId || latestHuddleId;
    if (!huddleId) {
      toast({ title: "Save the huddle first", description: "The recap send is a separate step." });
      return;
    }
    setBusy(true);
    try {
      const { error } = await supabase.functions.invoke("send-huddle-recap", { body: { huddleId } });
      if (error) throw error;
      toast({ title: "Recap sent", description: "Each person got their own note. A retry will not send it twice." });
      onOpenChange(false);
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
        <label className="block text-xs font-medium uppercase tracking-wide">Key decisions</label>
        <textarea
          value={decisions}
          onChange={(e) => setDecisions(e.target.value)}
          rows={4}
          placeholder="One decision per line"
          className="mt-1 w-full rounded-md border border-[#231F20]/20 bg-white px-3 py-2 text-sm text-[#231F20] dark:border-[#F4F6F7]/25 dark:bg-[#231F20] dark:text-[#F4F6F7]"
        />
        <label className="mt-3 block text-xs font-medium uppercase tracking-wide">Notes link</label>
        <input
          value={notesUrl}
          onChange={(e) => setNotesUrl(e.target.value)}
          placeholder="https://"
          className="mt-1 w-full rounded-md border border-[#231F20]/20 bg-white px-3 py-2 text-sm text-[#231F20] dark:border-[#F4F6F7]/25 dark:bg-[#231F20] dark:text-[#F4F6F7]"
        />
        <div className="mt-4 space-y-4">
          {people.map((person) => {
            const mine = items.filter((item) => item.personId === person.id);
            return (
              <section key={person.id} className="rounded-md border border-[#231F20]/15 p-3 dark:border-[#F4F6F7]/20">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold">{personName(person)}</h3>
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
                      onChange={(e) => patch(item.key, { quadrant: e.target.value as QuadKey })}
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
        <div className="mt-4 flex flex-wrap gap-2">
          <Button className="bg-[#FAE704] text-[#231F20] hover:brightness-[1.03]" disabled={busy} onClick={save}>
            {busy ? "Saving…" : "Save huddle"}
          </Button>
          <Button variant="outline" disabled={busy} onClick={send}>
            Send recap
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
