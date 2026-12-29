-- Close remaining pay leaks and keep avatar uploads inside size and type limits.
-- Audited paths: profiles pay columns, timesheet entry rates, pay_stubs, payroll_profiles,
-- payroll_remittances, finance payroll RPCs, delete-team-member, notifications, and avatars.
-- Does not send mail. Does not change production by itself.
-- Numbered after payroll privacy 20261229260000.

-- Staff pay lives on profiles today, and every signed-in teammate can read the row.
-- Hide the pay columns. A person still reads their own rate through profile_pay().
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles' and column_name = 'hourly_rate_cents'
  ) then
    revoke select (hourly_rate_cents, wage, payment_method, payment_email) on public.profiles from authenticated, anon;
    revoke update (hourly_rate_cents, wage, payment_method, payment_email) on public.profiles from authenticated, anon;
  end if;
end $$;

-- A later migration widens this return type. Drop first so a re-run does not fail.
drop function if exists public.profile_pay(uuid);
drop function if exists public.profile_pay_roster();

create or replace function public.profile_pay(p_user uuid)
returns table (
  hourly_rate_cents integer,
  wage text,
  payment_method text,
  payment_email text
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if (select auth.uid()) is null then
    raise exception 'sign in required';
  end if;
  if p_user is distinct from (select auth.uid()) and not public.has_finance_access() then
    raise exception 'pay is private';
  end if;
  return query
    select p.hourly_rate_cents, p.wage, p.payment_method, p.payment_email
    from public.profiles p
    where p.id = p_user;
end $$;

revoke all on function public.profile_pay(uuid) from public, anon;
grant execute on function public.profile_pay(uuid) to authenticated;

-- Finance payroll screens need every rate. Admins without finance get nothing back.
create or replace function public.profile_pay_roster()
returns table (
  user_id uuid,
  hourly_rate_cents integer,
  wage text,
  payment_method text,
  payment_email text
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.has_finance_access() then
    raise exception 'pay is private';
  end if;
  return query
    select p.id, p.hourly_rate_cents, p.wage, p.payment_method, p.payment_email
    from public.profiles p;
end $$;

revoke all on function public.profile_pay_roster() from public, anon;
grant execute on function public.profile_pay_roster() to authenticated;

-- Only finance access may change another person's rate or payment details.
create or replace function public.profile_pay_guard()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  -- SQL editor migrations run as postgres with no auth.uid(). Let that path through.
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles' and column_name = 'hourly_rate_cents'
  ) then
    return new;
  end if;
  if (select auth.uid()) is not null
     and (new.hourly_rate_cents is distinct from old.hourly_rate_cents
      or new.wage is distinct from old.wage
      or new.payment_method is distinct from old.payment_method
      or new.payment_email is distinct from old.payment_email)
     and not public.has_finance_access() then
    raise exception 'pay is private';
  end if;
  return new;
end $$;

drop trigger if exists trg_profile_pay_guard on public.profiles;
create trigger trg_profile_pay_guard
  before update on public.profiles
  for each row execute function public.profile_pay_guard();

-- Timesheet rows carry the rate used for payroll. Owners see their own rate.
-- Admins can approve hours. Only finance access sees someone else's rate.
create or replace function public.timesheet_entry_pay(p_entry uuid)
returns table (rate_amount_cents integer, expense_cents integer)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_owner uuid;
begin
  select t.user_id into v_owner
  from public.timesheet_entries e
  join public.timesheets t on t.id = e.timesheet_id
  where e.id = p_entry;
  if v_owner is null then
    raise exception 'entry not found';
  end if;
  if v_owner is distinct from (select auth.uid()) and not public.has_finance_access() then
    raise exception 'pay is private';
  end if;
  return query
    select e.rate_amount_cents, e.expense_cents
    from public.timesheet_entries e
    where e.id = p_entry;
end $$;

revoke all on function public.timesheet_entry_pay(uuid) from public, anon;
grant execute on function public.timesheet_entry_pay(uuid) to authenticated;

-- Hide the rate columns themselves. Hour approval still reads the rest of the row.
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'timesheet_entries' and column_name = 'rate_amount_cents'
  ) then
    revoke select (rate_amount_cents, expense_cents) on public.timesheet_entries from authenticated, anon;
  end if;
end $$;

create or replace function public.timesheet_entries_pay(p_sheet_ids uuid[])
returns table (id uuid, rate_amount_cents integer, expense_cents integer)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if (select auth.uid()) is null then
    raise exception 'sign in required';
  end if;
  return query
    select e.id, e.rate_amount_cents, e.expense_cents
    from public.timesheet_entries e
    join public.timesheets t on t.id = e.timesheet_id
    where e.timesheet_id = any(p_sheet_ids)
      and (t.user_id = (select auth.uid()) or public.has_finance_access());
end $$;

revoke all on function public.timesheet_entries_pay(uuid[]) from public, anon;
grant execute on function public.timesheet_entries_pay(uuid[]) to authenticated;

create or replace function public.timesheet_entry_pay_guard()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_owner uuid;
begin
  select user_id into v_owner from public.timesheets where id = new.timesheet_id;
  if (tg_op = 'INSERT' or new.rate_amount_cents is distinct from old.rate_amount_cents or new.expense_cents is distinct from old.expense_cents)
     and v_owner is distinct from (select auth.uid())
     and not public.has_finance_access() then
    raise exception 'pay is private';
  end if;
  return new;
end $$;

drop trigger if exists trg_timesheet_entry_pay_guard on public.timesheet_entries;
create trigger trg_timesheet_entry_pay_guard
  before insert or update on public.timesheet_entries
  for each row execute function public.timesheet_entry_pay_guard();

-- Avatar bucket: images only, 5 MB. The existing owner-folder policies stay.
update storage.buckets
set file_size_limit = 5242880,
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
where id = 'avatars';
