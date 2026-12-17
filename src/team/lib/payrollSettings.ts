import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/** The employer of record printed on pay stubs, CRA remittance reports and T4 exports. */
export type PayrollSettings = {
  legal_name: string; operating_name: string | null; cra_payroll_account: string;
  address: string; province: string; remitter_type: string;
};

/** Used only when the settings record cannot be read. Change the real values in Payroll setup. */
export const DEFAULT_PAYROLL_SETTINGS: PayrollSettings = {
  legal_name: "RHOZELAND MANIFESTO DESIGN INC.",
  operating_name: "Rhozeland",
  cra_payroll_account: "702481730RP0001",
  address: "Toronto, Ontario, Canada",
  province: "ON",
  remitter_type: "regular",
};

export const REMITTER_TYPES = [
  { value: "regular", label: "Regular (monthly, due the 15th)" },
  { value: "quarterly", label: "Quarterly" },
  { value: "accelerated_1", label: "Accelerated — threshold 1" },
  { value: "accelerated_2", label: "Accelerated — threshold 2" },
];

export const PAYROLL_SETTINGS_KEY = ["payroll_settings"];

export async function fetchPayrollSettings(): Promise<PayrollSettings> {
  const { data } = await (supabase as any).from("payroll_settings").select("legal_name, operating_name, cra_payroll_account, address, province, remitter_type").maybeSingle();
  return { ...DEFAULT_PAYROLL_SETTINGS, ...(data ?? {}) };
}

export function usePayrollSettings() {
  const q = useQuery({ queryKey: PAYROLL_SETTINGS_KEY, queryFn: fetchPayrollSettings, staleTime: 60_000 });
  return { settings: q.data ?? DEFAULT_PAYROLL_SETTINGS, isLoading: q.isLoading };
}
