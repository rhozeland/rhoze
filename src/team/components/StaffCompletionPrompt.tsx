// Login popup for current team members after finance launches the rollout.
// It waits until What's new is closed so two dialogs never stack.
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "../lib/auth";
import {
  PREVIEW_STAFF_COMPLETION,
  STAFF_COMPLETION_SUMMARY,
  staffFieldLabel,
  staffFieldLink,
  type StaffMissingField,
} from "../lib/staffCompletion";
import { whatsNewKey } from "./WhatsNew";

export function staffCompletionPreviewKey() {
  return "rz-staff-completion:preview";
}

export default function StaffCompletionPrompt({ preview }: { preview?: boolean }) {
  const { user, isTeam } = useAuth();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const userId = user?.id || (preview ? "preview" : "");

  const { data } = useQuery({
    queryKey: ["staff-my-completion", userId, preview],
    enabled: !!userId && (preview || isTeam),
    queryFn: async () => {
      if (preview) return PREVIEW_STAFF_COMPLETION;
      const { data: row, error } = await (supabase as any).rpc("staff_my_completion");
      if (error) throw error;
      return row;
    },
  });

  useEffect(() => {
    if (!userId || !data?.eligible || !data?.launched || data?.agreed_at) {
      setOpen(false);
      return;
    }
    // What's new stays first. This popup opens only after that note is gone.
    try {
      const skipForComplete = preview && typeof window !== "undefined" && window.location.hash.includes("complete=1");
      const whatsNewDone = skipForComplete || (preview
        ? localStorage.getItem(whatsNewKey("preview")) === "1" || localStorage.getItem(whatsNewKey(user?.id || "")) === "1"
        : localStorage.getItem(whatsNewKey(userId)) === "1");
      if (!whatsNewDone) {
        setOpen(false);
        return;
      }
      if (preview && localStorage.getItem(staffCompletionPreviewKey()) === "1") {
        setOpen(false);
        return;
      }
    } catch {
      /* private mode still shows the prompt */
    }
    setOpen(true);
  }, [userId, data, preview, user?.id]);

  // What's new writes localStorage, which does not retrigger the query. Listen for the close.
  useEffect(() => {
    const onDismiss = () => {
      if (data?.eligible && data?.launched && !data?.agreed_at) setOpen(true);
    };
    window.addEventListener("rz-whats-new-dismissed", onDismiss);
    return () => window.removeEventListener("rz-whats-new-dismissed", onDismiss);
  }, [data]);

  const agree = async () => {
    setSaving(true);
    try {
      if (preview) {
        localStorage.setItem(staffCompletionPreviewKey(), "1");
      } else {
        const { error } = await (supabase as any).rpc("staff_completion_ack", { p_version: data.version });
        if (error) throw error;
      }
      setOpen(false);
      qc.invalidateQueries({ queryKey: ["staff-my-completion"] });
    } finally {
      setSaving(false);
    }
  };

  if (!userId || !data?.launched) return null;
  const missing = (data.missing || []) as StaffMissingField[];

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) setOpen(false); }}>
      <DialogContent className="staff-complete max-w-md">
        <DialogHeader>
          <DialogTitle>Please update your team profile</DialogTitle>
          <DialogDescription>
            There are new changes. Fill in anything missing, then confirm you understand and agree.
          </DialogDescription>
        </DialogHeader>
        <ul className="space-y-2 text-sm leading-relaxed">
          <li>Timesheets now ask for the project, what you finished, proof when you have it, and a short wrap-up.</li>
          <li>Payroll and paystubs now live in this portal, including older statements carried over from QuickBooks.</li>
          <li>Vacation pay accrues at 4%. The stub shows the balance, including any opening amount carried in.</li>
        </ul>
        <p className="text-sm text-muted-foreground">{data.summary || STAFF_COMPLETION_SUMMARY}</p>
        {missing.length > 0 && (
          <div className="rounded-md border border-[#231F20]/15 bg-[#F4F6F7] p-3 text-sm dark:border-[#F4F6F7]/20 dark:bg-[#231F20]">
            <p className="font-medium">Still missing</p>
            <ul className="mt-2 space-y-1">
              {missing.map((field) => {
                const link = staffFieldLink(field, !!preview);
                return (
                  <li key={field}>
                    <Link className="underline underline-offset-2" to={link.href} onClick={() => setOpen(false)}>
                      {staffFieldLabel(field)}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
        <DialogFooter className="flex-col gap-2 sm:flex-col">
          <Button type="button" className="w-full" disabled={saving} onClick={agree}>
            I understand and agree
          </Button>
          <Button type="button" variant="ghost" className="w-full" onClick={() => setOpen(false)}>
            Remind me later
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
