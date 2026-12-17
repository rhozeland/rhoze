CREATE TABLE IF NOT EXISTS public.payroll_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  legal_name text NOT NULL DEFAULT 'RHOZELAND MANIFESTO DESIGN INC.',
  operating_name text DEFAULT 'Rhozeland',
  cra_payroll_account text NOT NULL DEFAULT '702481730RP0001',
  address text NOT NULL DEFAULT 'Toronto, Ontario, Canada',
  province text NOT NULL DEFAULT 'ON',
  remitter_type text NOT NULL DEFAULT 'regular',
  updated_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.payroll_settings TO authenticated;
GRANT ALL ON public.payroll_settings TO service_role;
ALTER TABLE public.payroll_settings ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Team reads payroll settings" ON public.payroll_settings;
CREATE POLICY "Team reads payroll settings" ON public.payroll_settings FOR SELECT TO authenticated
  USING (public.is_team_member((select auth.uid())));
DROP POLICY IF EXISTS "Admins insert payroll settings" ON public.payroll_settings;
CREATE POLICY "Admins insert payroll settings" ON public.payroll_settings FOR INSERT TO authenticated
  WITH CHECK (public.has_role((select auth.uid()), 'admin'::public.app_role));
DROP POLICY IF EXISTS "Admins update payroll settings" ON public.payroll_settings;
CREATE POLICY "Admins update payroll settings" ON public.payroll_settings FOR UPDATE TO authenticated
  USING (public.has_role((select auth.uid()), 'admin'::public.app_role))
  WITH CHECK (public.has_role((select auth.uid()), 'admin'::public.app_role));
DROP TRIGGER IF EXISTS payroll_settings_updated_at ON public.payroll_settings;
CREATE TRIGGER payroll_settings_updated_at BEFORE UPDATE ON public.payroll_settings
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
INSERT INTO public.payroll_settings (id) VALUES (true) ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.payroll_remittances (
  month text PRIMARY KEY CHECK (month ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  remitted_on date NOT NULL,
  amount_cents bigint NOT NULL CHECK (amount_cents >= 0),
  confirmation_number text,
  note text,
  recorded_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.payroll_remittances TO authenticated;
GRANT ALL ON public.payroll_remittances TO service_role;
ALTER TABLE public.payroll_remittances ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Admins manage remittances" ON public.payroll_remittances;
CREATE POLICY "Admins manage remittances" ON public.payroll_remittances FOR ALL TO authenticated
  USING (public.has_role((select auth.uid()), 'admin'::public.app_role))
  WITH CHECK (public.has_role((select auth.uid()), 'admin'::public.app_role));
DROP TRIGGER IF EXISTS payroll_remittances_updated_at ON public.payroll_remittances;
CREATE TRIGGER payroll_remittances_updated_at BEFORE UPDATE ON public.payroll_remittances
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.payroll_profiles ADD COLUMN IF NOT EXISTS vacation_pay_mode text NOT NULL DEFAULT 'paid_each_pay';
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'payroll_profiles_vacation_mode_chk') THEN
    ALTER TABLE public.payroll_profiles ADD CONSTRAINT payroll_profiles_vacation_mode_chk
      CHECK (vacation_pay_mode IN ('paid_each_pay', 'accrued'));
  END IF;
END $$;

ALTER TABLE public.pay_stubs ADD COLUMN IF NOT EXISTS vacation_accrued_cents bigint NOT NULL DEFAULT 0;
ALTER TABLE public.pay_stubs ADD COLUMN IF NOT EXISTS vacation_payout_cents bigint NOT NULL DEFAULT 0;

INSERT INTO public.payroll_tax_years (year, config) VALUES (2026, '{"cpp":{"rate":0.0595,"base_rate":0.0495,"rate2":0.04,"basic_exemption":3500,"max_pensionable":74600,"max_pensionable2":85000,"max_contribution":4230.45,"max_contribution2":416},"ei":{"rate":0.0163,"max_insurable":68900,"employer_multiplier":1.4,"max_premium":1123.07,"max_employer_premium":1572.3},"federal":{"basic_personal":16452,"basic_personal_min":14829,"bpa_phaseout_start":181440,"bpa_phaseout_end":258482,"canada_employment":1501,"lowest_rate":0.14,"brackets":[{"up_to":58523,"rate":0.14},{"up_to":117045,"rate":0.205},{"up_to":181440,"rate":0.26},{"up_to":258482,"rate":0.29},{"up_to":null,"rate":0.33}]},"provincial":{"ON":{"basic_personal":12989,"lowest_rate":0.0505,"brackets":[{"up_to":53891,"rate":0.0505},{"up_to":107785,"rate":0.0915},{"up_to":150000,"rate":0.1116},{"up_to":220000,"rate":0.1216},{"up_to":null,"rate":0.1316}],"surtax":[{"over":5818,"rate":0.2},{"over":7446,"rate":0.36}],"reduction_basic":300,"health_premium":true},"AB":{"basic_personal":22769,"lowest_rate":0.08,"approximate":true,"brackets":[{"up_to":61200,"rate":0.08},{"up_to":154259,"rate":0.1},{"up_to":185111,"rate":0.12},{"up_to":246813,"rate":0.13},{"up_to":370220,"rate":0.14},{"up_to":null,"rate":0.15}]},"BC":{"basic_personal":13216,"lowest_rate":0.0614,"approximate":true,"brackets":[{"up_to":50363,"rate":0.0614},{"up_to":100728,"rate":0.077},{"up_to":115648,"rate":0.105},{"up_to":140430,"rate":0.1229},{"up_to":190405,"rate":0.147},{"up_to":265545,"rate":0.168},{"up_to":null,"rate":0.205}]}}}'::jsonb)
ON CONFLICT (year) DO UPDATE SET config = jsonb_set(
  public.payroll_tax_years.config || EXCLUDED.config,
  '{provincial}',
  COALESCE(public.payroll_tax_years.config->'provincial', '{}'::jsonb) || (EXCLUDED.config->'provincial')
);