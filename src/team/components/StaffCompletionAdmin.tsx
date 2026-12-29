// Finance-only roster: who still owes profile details, and who has agreed.
// Ordinary admins never see this list. SIN digits never appear here.
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { toast } from "@/hooks/use-toast";
import { useFinanceAccess } from "../lib/financeAccess";
import { PREVIEW_COMPLETION_ROSTER, adminFieldLabel, staffFieldLabel, type AdminMissingField, type StaffMissingField } from "../lib/staffCompletion";

function SinReceivedButton({ userId, missing, preview }: { userId: string; missing: boolean; preview?: boolean }) {
  const qc = useQueryClient();
  const mark = async () => {
    if (preview) {
      toast({ title: "Preview only", description: "SIN received is not saved in preview." });
      return;
    }
    const { error } = await (supabase as any).rpc("payroll_mark_sin_received", { p_user: userId, p_received: missing });
    if (error) toast({ title: "Couldn't update SIN", description: error.message, variant: "destructive" });
    else {
      toast({ title: missing ? "SIN marked received" : "SIN marked not received" });
      qc.invalidateQueries({ queryKey: ["staff-completion-roster"] });
    }
  };
  return (
    <Button size="sm" variant="outline" className="mt-2 h-8 text-xs" onClick={mark}>
      {/* The label names the click, including when the SIN is already marked received. */}
      {missing ? "Mark SIN received" : "Mark SIN not received"}
    </Button>
  );
}

export default function StaffCompletionAdmin({ preview }: { preview?: boolean }) {
  const { hasFinance } = useFinanceAccess();
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const finance = preview || hasFinance;

  const { data: roster, isLoading } = useQuery({
    queryKey: ["staff-completion-roster", preview],
    enabled: finance,
    queryFn: async () => {
      if (preview) return PREVIEW_COMPLETION_ROSTER;
      const { data, error } = await (supabase as any).rpc("staff_completion_roster");
      if (error) throw error;
      return data ?? [];
    },
  });

  if (!finance) {
    return <p className="text-sm text-muted-foreground">Finance access is required to see profile completion.</p>;
  }

  const rollout = async () => {
    setBusy(true);
    try {
      if (preview) {
        toast({ title: "Preview only", description: "No notifications were sent." });
        return;
      }
      const { data, error } = await (supabase as any).rpc("staff_completion_rollout");
      if (error) throw error;
      toast({
        title: data ? `Asked ${data} teammate${data === 1 ? "" : "s"}` : "Everyone was already asked",
        description: "A second click does not send duplicates.",
      });
      qc.invalidateQueries({ queryKey: ["staff-completion-roster"] });
    } catch (e: any) {
      toast({ title: "Couldn't start the update", description: e.message, variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Profile completion</h2>
          <p className="text-sm text-muted-foreground">
            Launch once. Each current team member gets a bell notice and a DM. Community accounts are skipped.
            Staff fill address, phone, date of birth, emergency contact, and payment details. They give the full SIN privately to the owner, and finance marks it received.
            Job title, start date, and work type stay with the admin.
          </p>
        </div>
        <Button onClick={rollout} disabled={busy}>Ask the team to update</Button>
      </div>
      {isLoading ? (
        <p className="text-sm text-muted-foreground">Loading completion…</p>
      ) : (
        <>
        {/* Phone cards keep the roster readable without a sideways table. */}
        <div className="space-y-3 md:hidden">
          {(roster ?? []).map((row: any) => (
            <article key={row.user_id} className="rounded-lg border border-border bg-card p-3 text-sm">
              <h3 className="font-semibold">{row.display_name}</h3>
              <p className="mt-2"><span className="text-xs uppercase tracking-wide text-muted-foreground">Staff details</span><br />{row.profile_complete ? "Complete" : (row.missing || []).map((field: StaffMissingField) => staffFieldLabel(field)).join(", ")}</p>
              <p className="mt-2"><span className="text-xs uppercase tracking-wide text-muted-foreground">Admin details</span><br />{(row.admin_missing || []).length ? (row.admin_missing || []).map((field: AdminMissingField) => adminFieldLabel(field)).join(", ") : "Complete"}</p>
              <p className="mt-2 text-xs text-muted-foreground">Agreed: {row.agreed_at ? new Date(row.agreed_at).toLocaleString() : "Not yet"} · Asked: {row.notified_at ? "Yes" : "Not yet"}</p>
              <SinReceivedButton userId={row.user_id} missing={(row.missing || []).includes("sin_on_file")} preview={preview} />
            </article>
          ))}
        </div>
        <div className="hidden overflow-x-auto rounded-lg border border-border bg-card md:block">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-3 py-2 font-medium">Team member</th>
                <th className="px-3 py-2 font-medium">Staff details</th>
                <th className="px-3 py-2 font-medium">Admin details</th>
                <th className="px-3 py-2 font-medium">Agreed</th>
                <th className="px-3 py-2 font-medium">Asked</th>
                <th className="px-3 py-2 font-medium">SIN</th>
              </tr>
            </thead>
            <tbody>
              {(roster ?? []).map((row: any) => (
                <tr key={row.user_id} className="border-b border-border last:border-0">
                  <td className="px-3 py-2 font-medium">{row.display_name}</td>
                  <td className="px-3 py-2">
                    {row.profile_complete
                      ? "Complete"
                      : (row.missing || []).map((field: StaffMissingField) => staffFieldLabel(field)).join(", ")}
                  </td>
                  <td className="px-3 py-2">
                    {(row.admin_missing || []).length
                      ? (row.admin_missing || []).map((field: AdminMissingField) => adminFieldLabel(field)).join(", ")
                      : "Complete"}
                  </td>
                  <td className="px-3 py-2">{row.agreed_at ? new Date(row.agreed_at).toLocaleString() : "Not yet"}</td>
                  <td className="px-3 py-2">{row.notified_at ? "Yes" : "Not yet"}</td>
                  <td className="px-3 py-2"><SinReceivedButton userId={row.user_id} missing={(row.missing || []).includes("sin_on_file")} preview={preview} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        </>
      )}
    </div>
  );
}
