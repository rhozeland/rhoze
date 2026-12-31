// Shows whether this account has already traveled to rhozeland.app.
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { waitForAuthReady } from "@/integrations/supabase/auth-ready";
import { linkLabel, linkState, type LinkRow } from "./workspace-gate";
import "./approval-flow.css";

export default function RhozeosLink({ preview }: { preview?: "linked" | "sent" | "none" }) {
  // A missing row means not connected. A real link row with no RhozeOS id yet means the account was included.
  const seeded: LinkRow | undefined = preview === "none" ? null : preview === "linked" ? { status: "linked", rhozeos_user_id: "preview" } : preview === "sent" ? { status: "sent" } : undefined;
  const [row, setRow] = useState<LinkRow | undefined>(seeded);

  useEffect(() => {
    if (preview) return;
    let on = true;
    (async () => {
      // Wait for the restored session so this read is not sent with a stale token.
      await waitForAuthReady();
      const { data } = await supabase.auth.getUser();
      const id = data.user?.id;
      if (!id) { if (on) setRow(null); return; }
      const db = supabase as any;
      // Live rhozeos_links has no status column (that migration is not on production).
      // Ask only for rhozeos_user_id, which the original table already stores.
      const res = await db.from("rhozeos_links").select("rhozeos_user_id").eq("rhozeland_user_id", id).maybeSingle();
      // A missing table, denied grant, or bad filter must not break the profile.
      if (on) setRow(res.error ? null : (res.data || null));
    })().catch(() => { if (on) setRow(null); });
    return () => { on = false; };
  }, [preview]);

  if (row === undefined) return null;
  const state = linkState(row);
  return (
    <p className={`rz-link-pill${state === "linked" ? " is-on" : ""}`} aria-label="rhozeland.app connection">
      <i aria-hidden="true" />
      {linkLabel(state)}
    </p>
  );
}
