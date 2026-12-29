// Finance access is a separate grant from the admin role.
// Think of admin as "can run the team" and finance as "can see pay and the books".
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "./auth";

export function useFinanceAccess() {
  const { user } = useAuth();
  const preview = import.meta.env.DEV && typeof window !== "undefined" && window.location.hash.includes("preview=1");
  const query = useQuery({
    queryKey: ["finance-access", user?.id],
    enabled: !!user?.id && !preview,
    queryFn: async () => {
      const { data, error } = await (supabase as any).rpc("finance_my_access");
      if (error) return { role: null as string | null, has_owner: true };
      return data as { role: string | null; has_owner: boolean };
    },
  });
  return {
    preview,
    loading: !preview && query.isLoading,
    hasFinance: preview || !!query.data?.role,
    role: preview ? "owner" : query.data?.role ?? null,
  };
}
