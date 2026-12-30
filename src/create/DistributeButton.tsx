// One click sends a finished project to rhozeland.app and opens the signed handoff there.
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { RHOZEOS_APP_BASE } from "./distribution";
import "./approval-flow.css";

export default function DistributeButton({ project, preview = false }: { project: { id: string }; preview?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const go = async () => {
    setBusy(true);
    setErr("");
    // Preview has no signed token. It still lands on the same handoff path so the hop can be checked.
    if (preview || project.id === "preview") {
      window.location.assign(`${RHOZEOS_APP_BASE}/handoff?token=preview`);
      return;
    }
    const { data, error } = await supabase.functions.invoke("handoff-create", {
      body: {
        release_id: project.id,
        owner_consent: true,
        ticks: { roadmap: true, team: true, files: true, payments: false, goal_cad: null, deadline: null, backers_get: "" },
      },
    });
    setBusy(false);
    const redirect = data?.redirect as string | undefined;
    if (error || !redirect) {
      setErr("We couldn't open rhozeland.app. Nothing was sent. Try again.");
      return;
    }
    window.location.assign(redirect);
  };

  return (
    <div>
      <button type="button" className="rz-distribute" disabled={busy} onClick={go}>
        {busy ? "Opening" : "Distribute"}
      </button>
      <p className="rz-distribute-note">Your account, profile, files, and Rhoze points go with this project to rhozeland.app. Points have no cash value.</p>
      {err && <p role="alert">{err}</p>}
    </div>
  );
}
