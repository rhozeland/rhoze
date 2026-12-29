-- Move staff pay rates off the public profiles row, and let finance record
-- vacation balances owed before portal payroll. Also store period dates on
-- imported pay stubs that have no timesheet period.
-- Idempotent. Does not send mail. Does not change production by itself.
-- Numbered after pay privacy 20261229270000.

alter table public.payroll_profiles add column if not exists hourly_rate_cents integer not null default 0;
alter table public.payroll_profiles add column if not exists wage text;
alter table public.payroll_profiles add column if not exists opening_vacation_balance_cents integer not null default 0;

alter table public.payroll_profiles drop constraint if exists payroll_profiles_hourly_rate_chk;
alter table public.payroll_profiles add constraint payroll_profiles_hourly_rate_chk check (hourly_rate_cents >= 0);
alter table public.payroll_profiles drop constraint if exists payroll_profiles_opening_vacation_chk;
alter table public.payroll_profiles add constraint payroll_profiles_opening_vacation_chk check (opening_vacation_balance_cents >= 0);

alter table public.pay_stubs add column if not exists period_start date;
alter table public.pay_stubs add column if not exists period_end date;
alter table public.pay_stubs add column if not exists statement_pay_date date;

-- Copy any rate still sitting on profiles into the private payroll row.
-- A later migration drops these columns. Skip the copy when they are already gone.
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles' and column_name = 'hourly_rate_cents'
  ) then
    insert into public.payroll_profiles (user_id, hourly_rate_cents, wage)
    select p.id, coalesce(p.hourly_rate_cents, 0), p.wage
    from public.profiles p
    where coalesce(p.hourly_rate_cents, 0) > 0 or nullif(trim(p.wage), '') is not null
    on conflict (user_id) do update
    set hourly_rate_cents = case
          when public.payroll_profiles.hourly_rate_cents = 0 then excluded.hourly_rate_cents
          else public.payroll_profiles.hourly_rate_cents
        end,
        wage = coalesce(public.payroll_profiles.wage, excluded.wage);

    update public.profiles
    set hourly_rate_cents = 0,
        wage = null
    where hourly_rate_cents <> 0 or wage is not null;

    revoke select (hourly_rate_cents, wage) on public.profiles from authenticated, anon;
    revoke update (hourly_rate_cents, wage) on public.profiles from authenticated, anon;
  end if;
end $$;

-- A person may read their own rate. Only finance access may change it.
drop function if exists public.profile_pay(uuid);
drop function if exists public.profile_pay_roster();
create or replace function public.profile_pay(p_user uuid)
returns table (
  hourly_rate_cents integer,
  wage text,
  payment_method text,
  payment_email text,
  opening_vacation_balance_cents integer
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
    select coalesce(pp.hourly_rate_cents, 0), pp.wage, p.payment_method, p.payment_email,
           coalesce(pp.opening_vacation_balance_cents, 0)
    from public.profiles p
    left join public.payroll_profiles pp on pp.user_id = p.id
    where p.id = p_user;
end $$;

create or replace function public.profile_pay_roster()
returns table (
  user_id uuid,
  hourly_rate_cents integer,
  wage text,
  payment_method text,
  payment_email text,
  opening_vacation_balance_cents integer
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
    select p.id, coalesce(pp.hourly_rate_cents, 0), pp.wage, p.payment_method, p.payment_email,
           coalesce(pp.opening_vacation_balance_cents, 0)
    from public.profiles p
    left join public.payroll_profiles pp on pp.user_id = p.id;
end $$;

revoke all on function public.profile_pay(uuid) from public, anon;
grant execute on function public.profile_pay(uuid) to authenticated;
revoke all on function public.profile_pay_roster() from public, anon;
grant execute on function public.profile_pay_roster() to authenticated;

-- Keep the old profile columns locked even if a later grant is added.
create or replace function public.profile_pay_guard()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles' and column_name = 'hourly_rate_cents'
  ) then
    return new;
  end if;
  if new.hourly_rate_cents is distinct from old.hourly_rate_cents
     or new.wage is distinct from old.wage
     or new.payment_method is distinct from old.payment_method
     or new.payment_email is distinct from old.payment_email then
    if (select auth.uid()) is not null and not public.has_finance_access() then
      raise exception 'pay is private';
    end if;
    if (select auth.uid()) is not null
       and (new.hourly_rate_cents is distinct from old.hourly_rate_cents or new.wage is distinct from old.wage) then
      raise exception 'pay rates live on the payroll profile';
    end if;
  end if;
  return new;
end $$;

create or replace function public.payroll_rate_guard()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if (tg_op = 'INSERT' and (coalesce(new.hourly_rate_cents, 0) <> 0 or new.wage is not null or coalesce(new.opening_vacation_balance_cents, 0) <> 0))
     or (tg_op = 'UPDATE' and (
       new.hourly_rate_cents is distinct from old.hourly_rate_cents
       or new.wage is distinct from old.wage
       or new.opening_vacation_balance_cents is distinct from old.opening_vacation_balance_cents
     )) then
    -- Migrations and the service role have no signed-in user.
    if (select auth.uid()) is not null and not public.has_finance_access() then
      raise exception 'pay is private';
    end if;
  end if;
  return new;
end $$;

drop trigger if exists trg_payroll_rate_guard on public.payroll_profiles;
create trigger trg_payroll_rate_guard
  before insert or update on public.payroll_profiles
  for each row execute function public.payroll_rate_guard();
