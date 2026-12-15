// /auth/handoff?token= opens a rhozeland.com session from a RhozeOS-signed token.
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Shell } from "./shared";

export default function AuthHandoff() {
  const [message, setMessage] = useState("Signing you in…");
  useEffect(() => {
    const token = new URLSearchParams(location.search).get("token") || "";
    if (!token) { setMessage("This sign-in link is missing its token."); return; }
    let on = true;
    supabase.functions.invoke("auth-handoff", { body: { token } }).then(async ({ data, error }) => {
      if (!on) return;
      const payload = data as { token_hash?: string; type?: "magiclink"; error?: string } | null;
      if (error || !payload?.token_hash) { setMessage("That sign-in link has expired. Open RhozeOS and try again."); return; }
      const { error: otpError } = await supabase.auth.verifyOtp({ token_hash: payload.token_hash, type: "magiclink" });
      if (!on) return;
      if (otpError) { setMessage("We could not finish signing you in. Ask RhozeOS for a fresh link."); return; }
      location.replace("/me");
    }).catch(() => { if (on) setMessage("We could not finish signing you in. Ask RhozeOS for a fresh link."); });
    return () => { on = false; };
  }, []);
  return <Shell><div className="rz-card"><h1>One account</h1><p>{message}</p></div></Shell>;
}
