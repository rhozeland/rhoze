// Public Square application id for the Web Payments SDK. The access token never leaves the server.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { squareLocationId, squareHost } from "../_shared/square.ts";
import { squareFetch, squareReady } from "../_shared/square-client.ts";

const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

async function applicationIdFromToken() {
  const envId = String(Deno.env.get("SQUARE_APPLICATION_ID") || Deno.env.get("SQUARE_APP_ID") || "").trim();
  if (envId) return envId;
  const token = Deno.env.get("SQUARE_ACCESS_TOKEN") || "";
  if (token) {
    const res = await fetch(`${squareHost(Deno.env.get("SQUARE_ENVIRONMENT"))}/oauth2/token/status`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.client_id) return String(data.client_id);
  }
  if (!squareReady()) return "";
  const res = await squareFetch("/oauth2/token/status", { method: "POST", headers: { "Content-Type": "application/json" } });
  const data = await res.json().catch(() => ({}));
  return res.ok && data.client_id ? String(data.client_id) : "";
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const auth = req.headers.get("Authorization") || "";
  const userClient = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
  const { data: { user } } = await userClient.auth.getUser();
  if (!user) return json({ error: "Sign in required" }, 401);
  const application_id = await applicationIdFromToken();
  return json({
    application_id: application_id || null,
    location_id: squareLocationId(Deno.env.get("SQUARE_LOCATION_ID")),
    in_page: Boolean(application_id),
  });
});
