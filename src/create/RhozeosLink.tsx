// Shows whether this account has already traveled to rhozeland.app.
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { linkLabel, linkState, type LinkRow } from "./workspace-gate";
import "./approval-flow.css";

export default function RhozeosLink({ preview }: { preview?: "linked" | "sent" | "none" }) {
  // A missing row means not connected. A real link row with no RhozeOS id yet means the account was included.
  const seeded: LinkRow | undefined = preview === "none" ? null : preview === "linked" ? { status: "linked", rhozeos_user_id: "preview" } : preview === "sent" ? { status: "sent" } : undefined;
  const [row, setRow] = useState<LinkRow | undefined>(seeded);

  useEffect(() => {
    if (preview) return;
    let on = true;
    supabase.auth.getUser().then(async ({ data }) => {
      const id = data.user?.id;
      if (!id) { if (on) setRow(null); return; }
      const db = supabase as any;
      // status is new. If the migration is not applied yet, the id column still answers.
      let res = await db.from("rhozeos_links").select("status,rhozeos_user_id").eq("rhozeland_user_id", id).maybeSingle();
      if (res.error) res = await db.from("rhozeos_links").select("rhozeos_user_id").eq("rhozeland_user_id", id).maybeSingle();
      if (on) setRow(res.data || null);
    });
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
