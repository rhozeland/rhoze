-- Payroll privacy: other people's pay data is for finance access, not every admin.
-- Each person still reads their own stubs and payroll profile.
-- Admins can still approve timesheet hours. This file does not send mail or change production by itself.
-- Numbered after finance 20261229230000 and timesheet 20261229250000.

-- Pay stubs: owner reads their own. Finance access reads and writes everyone's.
drop policy if exists "User reads own stubs or admin all" on public.pay_stubs;
drop policy if exists "Admins manage stubs" on public.pay_stubs;
drop policy if exists pay_stubs_read_own_or_finance on public.pay_stubs;
create policy pay_stubs_read_own_or_finance on public.pay_stubs
  for select to authenticated
  using (user_id = (select auth.uid()) or public.has_finance_access());
drop policy if exists pay_stubs_finance_write on public.pay_stubs;
create policy pay_stubs_finance_write on public.pay_stubs
  for all to authenticated
  using (public.has_finance_access())
  with check (public.has_finance_access());

-- Payroll profiles hold tax setup. Self can read. Finance access manages everyone.
drop policy if exists "Payroll profiles readable by self or admin" on public.payroll_profiles;
drop policy if exists "Admins insert payroll profiles" on public.payroll_profiles;
drop policy if exists "Admins update payroll profiles" on public.payroll_profiles;
drop policy if exists "Admins delete payroll profiles" on public.payroll_profiles;
drop policy if exists payroll_profiles_read_own_or_finance on public.payroll_profiles;
create policy payroll_profiles_read_own_or_finance on public.payroll_profiles
  for select to authenticated
  using (user_id = (select auth.uid()) or public.has_finance_access());
drop policy if exists payroll_profiles_finance_write on public.payroll_profiles;
create policy payroll_profiles_finance_write on public.payroll_profiles
  for all to authenticated
  using (public.has_finance_access())
  with check (public.has_finance_access());

-- Remittances are company payroll filings. Finance access only.
drop policy if exists "Admins manage remittances" on public.payroll_remittances;
drop policy if exists payroll_remittances_finance on public.payroll_remittances;
create policy payroll_remittances_finance on public.payroll_remittances
  for all to authenticated
  using (public.has_finance_access())
  with check (public.has_finance_access());

-- Employer payroll settings stay readable so a person can download their own stub.
-- Only finance access may change the legal name or CRA account.
drop policy if exists "Admins insert payroll settings" on public.payroll_settings;
drop policy if exists "Admins update payroll settings" on public.payroll_settings;
drop policy if exists payroll_settings_finance_insert on public.payroll_settings;
create policy payroll_settings_finance_insert on public.payroll_settings
  for insert to authenticated
  with check (public.has_finance_access());
drop policy if exists payroll_settings_finance_update on public.payroll_settings;
create policy payroll_settings_finance_update on public.payroll_settings
  for update to authenticated
  using (public.has_finance_access())
  with check (public.has_finance_access());
