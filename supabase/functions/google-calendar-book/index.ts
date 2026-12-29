// After a native booking, try to put the call on Google Calendar with a Meet link.
// If the connector is missing, the booking stays and this returns connected: false.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const GATEWAY = "https://connector-gateway.lovable.dev/google_calendar/calendar/v3";
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const body = await req.json().catch(() => ({}));
  // The site asks this first, so a missing calendar shows Request a call instead of a dead picker.
  if (body.probe) {
    const ready = !!(Deno.env.get("LOVABLE_API_KEY") && Deno.env.get("GOOGLE_CALENDAR_API_KEY"));
    return json({ connected: ready });
  }
  const auth = req.headers.get("Authorization") || "";
  if (!auth.startsWith("Bearer ")) return json({ error: "unauthorized" }, 401);
  const userClient = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
  const { data: { user } } = await userClient.auth.getUser();
  if (!user) return json({ error: "unauthorized" }, 401);
  const releaseId = String(body.release_id || "");
  if (!/^[0-9a-f-]{36}$/i.test(releaseId)) return json({ error: "project required" }, 400);
  const { data: allowed } = await userClient.rpc("rz_release_reader", { _rid: releaseId });
  if (!allowed) return json({ error: "not allowed" }, 403);

  const lovable = Deno.env.get("LOVABLE_API_KEY") || "";
  const calKey = Deno.env.get("GOOGLE_CALENDAR_API_KEY") || "";
  if (!lovable || !calKey) {
    return json({ connected: false, notice: "The booking is saved. Rhozeland will send the join details." });
  }

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const bookingId = String(body.booking_id || "");
  // Prefer the booking the browser just saved. The latest slot is only a fallback.
  let bookingQuery = admin.from("bookings").select("id,slot_start,slot_end,email,name,google_event_id,meet_url,release_id").eq("release_id", releaseId).neq("status", "cancelled");
  if (/^[0-9a-f-]{36}$/i.test(bookingId)) bookingQuery = bookingQuery.eq("id", bookingId);
  else bookingQuery = bookingQuery.order("slot_start", { ascending: false }).limit(1);
  const { data: booking } = await bookingQuery.maybeSingle();
  if (!booking) return json({ error: "no booking" }, 404);
  if (booking.google_event_id) return json({ connected: true, meet_url: booking.meet_url, reused: true });

  const calendarId = encodeURIComponent(Deno.env.get("GOOGLE_CALENDAR_ID") || "primary");
  const event = {
    summary: `Rhozeland call: ${booking.name || "Client"}`,
    description: "Project call booked on rhozeland.com",
    start: { dateTime: booking.slot_start },
    end: { dateTime: booking.slot_end },
    attendees: booking.email ? [{ email: booking.email }] : [],
    conferenceData: { createRequest: { requestId: booking.id, conferenceSolutionKey: { type: "hangoutsMeet" } } },
  };
  const res = await fetch(`${GATEWAY}/calendars/${calendarId}/events?conferenceDataVersion=1`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${lovable}`,
      "X-Connection-Api-Key": calKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(event),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) return json({ connected: true, notice: "Calendar event was not created. The booking is still saved." });
  const meet = data.hangoutLink || data.conferenceData?.entryPoints?.[0]?.uri || null;
  await admin.from("bookings").update({ google_event_id: data.id || null, meet_url: meet }).eq("id", booking.id);
  return json({ connected: true, meet_url: meet, event_id: data.id || null });
});
