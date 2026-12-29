// Admins keep the huddle tab list here. Active profiles outside this roster stay off the board.
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "@/hooks/use-toast";
import { personName, type MatrixPerson } from "../lib/priorityMatrix";
import "./priority-matrix.css";

export default function HuddleRosterEditor({
  open, onOpenChange, roster,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  roster: MatrixPerson[];
}) {
  const qc = useQueryClient();
  const [pick, setPick] = useState("");

  const { data: candidates } = useQuery({
    queryKey: ["huddle-roster-candidates"],
    enabled: open,
    queryFn: async () => {
      const { data, error } = await supabase.from("profiles").select("id, display_name, email, department").order("display_name");
      if (error) throw error;
      return (data ?? []) as MatrixPerson[];
    },
  });

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["huddle-roster"] });
    qc.invalidateQueries({ queryKey: ["huddle-roster-people"] });
  };

  const add = async () => {
    if (!pick) return;
    const { error } = await supabase.from("huddle_roster").upsert({ user_id: pick, group_key: "team", active: true, sort_order: roster.length + 1 });
    if (error) {
      toast({ title: "Couldn't add that person", description: error.message, variant: "destructive" });
      return;
    }
    setPick("");
    refresh();
  };

  const remove = async (id: string) => {
    const { error } = await supabase.from("huddle_roster").update({ active: false }).eq("user_id", id).eq("group_key", "team");
    if (error) {
      toast({ title: "Couldn't update the roster", description: error.message, variant: "destructive" });
      return;
    }
    refresh();
  };

  const available = (candidates ?? []).filter((person) => !roster.some((row) => row.id === person.id));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-[#F4F6F7] text-[#231F20] sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Huddle roster</DialogTitle>
        </DialogHeader>
        <p className="text-sm opacity-70">Only these people get a tab on the priority matrix.</p>
        <div className="pm-roster">
          {roster.map((person) => (
            <div key={person.id} className="pm-roster-row">
              <span>{personName(person)}</span>
              <button type="button" className="pm-btn pm-btn-ghost" onClick={() => remove(person.id)}>Remove</button>
            </div>
          ))}
          <label className="text-xs font-medium uppercase tracking-wide">Add a teammate</label>
          <select value={pick} onChange={(e) => setPick(e.target.value)}>
            <option value="">Choose a person</option>
            {available.map((person) => (
              <option key={person.id} value={person.id}>{personName(person)}</option>
            ))}
          </select>
          <button type="button" className="pm-btn" onClick={add} disabled={!pick}>Add to roster</button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
