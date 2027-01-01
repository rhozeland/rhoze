// One-time note for signed-in team members. Dismissal stays on this device, keyed by person and version.
// It does not send email or create a notification.
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useAuth } from "../lib/auth";

export const WHATS_NEW_VERSION = "portal-2026-12";

export function whatsNewKey(userId: string) {
  return `rz-whats-new:${userId}:${WHATS_NEW_VERSION}`;
}

export default function WhatsNew({ preview }: { preview?: boolean }) {
  const { user } = useAuth();
  const userId = user?.id || (preview ? "preview" : "");
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!userId) return;
    try {
      // Preview screenshots of the profile-update popup skip this note with complete=1.
      const skipForComplete = preview && typeof window !== "undefined" && window.location.hash.includes("complete=1");
      setOpen(!skipForComplete && localStorage.getItem(whatsNewKey(userId)) !== "1");
    } catch {
      setOpen(true);
    }
  }, [userId, preview]);

  const dismiss = () => {
    if (userId) {
      try { localStorage.setItem(whatsNewKey(userId), "1"); } catch { /* private mode still closes the note */ }
    }
    setOpen(false);
    // The profile-update popup waits for this note so the two dialogs never stack.
    window.dispatchEvent(new Event("rz-whats-new-dismissed"));
  };

  if (!userId) return null;
  const timeHref = preview ? "/time?preview=1" : "/time";
  const docsHref = preview ? "/docs?preview=1" : "/docs";

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) dismiss(); }}>
      <DialogContent className="whats-new max-w-md">
        <DialogHeader>
          <DialogTitle>What&apos;s new</DialogTitle>
          <DialogDescription>
            A short note about the team portal update. Close it when you are done.
          </DialogDescription>
        </DialogHeader>
        <ul className="space-y-2 text-sm leading-relaxed">
          <li>Timesheets need a short description of the work; project links, proof, and the wrap-up are optional.</li>
          <li>Your paystubs are in Time and Pay.</li>
          <li>You can add a profile photo on your team profile.</li>
        </ul>
        <DialogFooter className="flex-col gap-2 sm:flex-col">
          <Button asChild className="w-full" onClick={dismiss}>
            <Link to={timeHref}>Open Time and Pay</Link>
          </Button>
          <Button asChild variant="outline" className="w-full" onClick={dismiss}>
            <Link to={`${docsHref}#timesheet-guide-heading`}>Open the Docs guide</Link>
          </Button>
          <Button type="button" variant="ghost" className="w-full" onClick={dismiss}>Got it</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
