// Ask the calendar function whether booking can offer a Meet link. Native times still show if this is false.
import { supabase } from "@/integrations/supabase/client";

export async function calendarReady() {
  try {
    const { data, error } = await supabase.functions.invoke("google-calendar-book", { body: { probe: true } });
    if (error) return false;
    return data?.connected === true;
  } catch {
    return false;
  }
}

export function scheduleUrl() {
  return String(import.meta.env.VITE_CALL_SCHEDULE_URL || "");
}
