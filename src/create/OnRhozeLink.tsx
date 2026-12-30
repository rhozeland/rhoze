// Shows the Rhoze pitch after handoff-complete writes the URL back.
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export default function OnRhozeLink({ releaseId, preview = false }: { releaseId: string; preview?: boolean }) {
  const [href, setHref] = useState(preview ? "https://rhozeland.app/pitch/preview" : "");

  useEffect(() => {
    if (preview || !releaseId) return;
    let on = true;
    const db = supabase as any;
    // Only this project's imported row. The pitch URL is public on Rhoze.
    db.from("rz_handoffs").select("rhozeos_url,status").eq("release_id", releaseId).eq("status", "imported").maybeSingle()
      .then((res: { data?: { rhozeos_url?: string | null } | null }) => {
        const url = String(res.data?.rhozeos_url || "");
        if (on && /^https:\/\/(www\.)?rhozeland\.app\/pitch\//i.test(url)) setHref(url);
      });
    return () => { on = false; };
  }, [releaseId, preview]);

  if (!href) return null;
  return (
    <p className="rz-distribute-note">
      On Rhoze. <a href={href} target="_blank" rel="noreferrer">Open the pitch</a>
    </p>
  );
}
