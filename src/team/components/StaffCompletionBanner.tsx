// Profile-page prompt. Stays visible until required details are filled and the person agrees.
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "../lib/auth";
import {
  PREVIEW_STAFF_COMPLETION,
  staffFieldLabel,
  staffFieldLink,
  type StaffMissingField,
} from "../lib/staffCompletion";

export default function StaffCompletionBanner({ preview }: { preview?: boolean }) {
  const { user, isTeam } = useAuth();
  const { data } = useQuery({
    queryKey: ["staff-my-completion", user?.id, preview],
    enabled: preview || (!!user?.id && isTeam),
    queryFn: async () => {
      if (preview) return PREVIEW_STAFF_COMPLETION;
      const { data: row, error } = await (supabase as any).rpc("staff_my_completion");
      if (error) throw error;
      return row;
    },
  });

  if (!data?.eligible || !data?.launched) return null;
  const missing = (data.missing || []) as StaffMissingField[];
  const agreed = !!data.agreed_at;
  if (agreed && missing.length === 0) return null;

  return (
    <section className="staff-complete-banner rounded-lg border border-[#231F20]/15 bg-[#F4F6F7] p-4 text-[#231F20] dark:border-[#F4F6F7]/20 dark:bg-[#231F20] dark:text-[#F4F6F7]">
      <p className="text-xs uppercase tracking-[0.16em] opacity-70">Profile update</p>
      <h2 className="mt-1 text-lg font-semibold">New portal changes need your confirmation</h2>
      <p className="mt-1 text-sm opacity-80">
        Timesheets follow the new standard, payroll lives here, and vacation pay accrues at 4%.
        Update anything missing, then confirm you understand and agree.
      </p>
      {missing.length > 0 ? (
        <ul className="mt-3 space-y-1 text-sm">
          {missing.map((field) => {
            const link = staffFieldLink(field, !!preview);
            return (
              <li key={field}>
                Missing:{" "}
                <Link className="font-medium underline underline-offset-2" to={link.href}>
                  {staffFieldLabel(field)}
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="mt-3 text-sm">Your required details are in. Please confirm you understand and agree.</p>
      )}
      {!agreed && (
        <p className="mt-2 text-xs opacity-70">The confirmation popup appears after you close What's new.</p>
      )}
    </section>
  );
}
