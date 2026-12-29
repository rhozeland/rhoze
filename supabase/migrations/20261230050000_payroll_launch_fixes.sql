-- Launch fixes after the payroll privacy migrations.
-- Idempotent. Does not send mail. Does not change production by itself.
-- Numbered after client workspace 20261230000000 and payroll rates 20261230040000.

-- Profile updates must not read revoked pay columns inside the policy check.
create or replace function public.profile_member_update_ok(p_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select p_id = (select auth.uid())
    and not (p.department is distinct from (select x.department from public.profiles x where x.id = p_id))
  from public.profiles p
  where p.id = p_id;
$$;

-- The check above only proves the row is the caller's. Locked fields are compared in the trigger below,
-- which can read columns the caller cannot select.
create or replace function public.profile_member_lock()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (select auth.uid()) is null or public.has_role((select auth.uid()), 'admin') then
    return new;
  end if;
  if new.id is distinct from (select auth.uid()) then
    raise exception 'profile is private';
  end if;
  if new.department is distinct from old.department
     or new.job_title is distinct from old.job_title
     or new.employment_status is distinct from old.employment_status
     or new.started_at is distinct from old.started_at
     or new.ended_at is distinct from old.ended_at
     or new.program is distinct from old.program then
    raise exception 'those profile fields are locked';
  end if;
  return new;
end $$;

drop trigger if exists trg_profile_member_lock on public.profiles;
create trigger trg_profile_member_lock
  before update on public.profiles
  for each row execute function public.profile_member_lock();

drop policy if exists "Users update own profile (member fields)" on public.profiles;
create policy "Users update own profile (member fields)"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- Personal fields stay with the person and admins. Internal notes stay with admins.
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles' and column_name = 'date_of_birth'
  ) then
    revoke select (
      date_of_birth, phone, address,
      emergency_contact_name, emergency_contact_relation, emergency_contact_phone,
      employment_notes, internal_notes
    ) on public.profiles from authenticated, anon;
  end if;
end $$;

create or replace function public.profile_private(p_user uuid)
returns table (
  date_of_birth date,
  phone text,
  address text,
  emergency_contact_name text,
  emergency_contact_relation text,
  emergency_contact_phone text,
  employment_notes text,
  internal_notes text
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_admin boolean := public.has_role((select auth.uid()), 'admin');
begin
  if (select auth.uid()) is null then
    raise exception 'sign in required';
  end if;
  if p_user is distinct from (select auth.uid()) and not v_admin then
    raise exception 'profile is private';
  end if;
  if to_regclass('public.profile_hr') is not null then
    return query
      select h.date_of_birth, h.phone, h.address,
             h.emergency_contact_name, h.emergency_contact_relation, h.emergency_contact_phone,
             h.employment_notes,
             case when v_admin and to_regclass('public.profile_admin_notes') is not null then (select n.internal_notes from public.profile_admin_notes n where n.user_id = h.user_id) else null end
      from public.profile_hr h
      where h.user_id = p_user;
    return;
  end if;
  return query
    select p.date_of_birth, p.phone, p.address,
           p.emergency_contact_name, p.emergency_contact_relation, p.emergency_contact_phone,
           case when v_admin or p.id = (select auth.uid()) then p.employment_notes else null end,
           case when v_admin then p.internal_notes else null end
    from public.profiles p
    where p.id = p_user;
end $$;

revoke all on function public.profile_private(uuid) from public, anon;
grant execute on function public.profile_private(uuid) to authenticated;

-- Payment details move beside the rate.
alter table public.payroll_profiles add column if not exists payment_method text;
alter table public.payroll_profiles add column if not exists payment_email text;

do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles' and column_name = 'payment_email'
  ) then
    insert into public.payroll_profiles (user_id, payment_method, payment_email)
    select p.id, p.payment_method, p.payment_email
    from public.profiles p
    where p.payment_method is not null or p.payment_email is not null
    on conflict (user_id) do update
    set payment_method = coalesce(public.payroll_profiles.payment_method, excluded.payment_method),
        payment_email = coalesce(public.payroll_profiles.payment_email, excluded.payment_email);

    update public.profiles
    set payment_method = null, payment_email = null
    where payment_method is not null or payment_email is not null;
  end if;
end $$;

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
  if (select auth.uid()) is null then raise exception 'sign in required'; end if;
  if p_user is distinct from (select auth.uid()) and not public.has_finance_access() then
    raise exception 'pay is private';
  end if;
  return query
    select coalesce(pp.hourly_rate_cents, 0), pp.wage, pp.payment_method, pp.payment_email,
           coalesce(pp.opening_vacation_balance_cents, 0)
    from public.payroll_profiles pp
    where pp.user_id = p_user;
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
  if not public.has_finance_access() then raise exception 'pay is private'; end if;
  return query
    select pp.user_id, pp.hourly_rate_cents, pp.wage, pp.payment_method, pp.payment_email, pp.opening_vacation_balance_cents
    from public.payroll_profiles pp;
end $$;

revoke all on function public.profile_pay(uuid) from public, anon;
grant execute on function public.profile_pay(uuid) to authenticated;
revoke all on function public.profile_pay_roster() from public, anon;
grant execute on function public.profile_pay_roster() to authenticated;

-- Submit checks must read expense amounts even though callers cannot select that column.
create or replace function public.timesheet_guard_submit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_open boolean;
  v_bad integer;
  v_objectives integer;
begin
  if new.status = 'submitted' and (old.status is distinct from 'submitted') then
    if old.status = 'approved' then
      return new;
    end if;
    select is_open into v_open from public.timesheet_periods where id = new.period_id;
    if v_open is false then
      raise exception 'This pay period is closed.';
    end if;
    if coalesce(new.standard_version, 0) >= 1 then
      select count(*) into v_objectives
      from public.huddle_objectives
      where active = true and (owner_id = new.user_id or owner_id is null);
      if length(btrim(coalesce(new.work_summary, ''))) < 12
         or length(btrim(coalesce(new.next_period_goals, ''))) < 8
         or length(btrim(coalesce(new.kpi_progress, ''))) < 8
         or (v_objectives > 0 and length(btrim(coalesce(new.huddle_progress, ''))) < 8) then
        raise exception 'Add a short wrap-up before submitting: highlights, KPIs, and next goals.';
      end if;
      select count(*) into v_bad
      from public.timesheet_entries e
      where e.timesheet_id = new.id
        and coalesce(e.hours, 0) > 0
        and (
          length(btrim(coalesce(e.deliverable, ''))) < 12
          or (e.project_id is null and e.release_id is null and coalesce(e.internal_area, '') = '')
        );
      if v_bad > 0 then
        raise exception 'Each work block needs a sentence of what you finished, plus a project or internal area.';
      end if;
    end if;
  end if;
  return new;
end $$;

-- Employees keep their expenses. The hourly rate comes from payroll unless finance sets it.
create or replace function public.timesheet_entry_rate_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_owner uuid;
  v_rate integer;
begin
  if (select auth.uid()) is null or public.has_finance_access() then
    return new;
  end if;
  select user_id into v_owner from public.timesheets where id = new.timesheet_id;
  if v_owner is distinct from (select auth.uid()) then
    raise exception 'pay is private';
  end if;
  if new.work_type = 'specialist' then
    new.rate_amount_cents := 3000;
  elsif new.work_type = 'reimbursement' then
    new.rate_amount_cents := 0;
  else
    select coalesce(hourly_rate_cents, 0) into v_rate from public.payroll_profiles where user_id = v_owner;
    new.rate_amount_cents := coalesce(v_rate, 0);
  end if;
  return new;
end $$;

drop trigger if exists trg_timesheet_entry_rate_guard on public.timesheet_entries;
create trigger trg_timesheet_entry_rate_guard
  before insert or update on public.timesheet_entries
  for each row execute function public.timesheet_entry_rate_guard();

-- Notices are not a public RPC. A DM goes only into the thread between these two people.
create or replace function public.timesheet_notify(
  p_user uuid,
  p_period uuid,
  p_kind text,
  p_body text,
  p_once boolean default true
) returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_link text := '/time';
  v_thread uuid;
  v_sender uuid := (select auth.uid());
begin
  if v_sender is not null
     and not public.has_role(v_sender, 'admin')
     and not public.has_finance_access()
     and v_sender is distinct from p_user then
    raise exception 'not allowed';
  end if;
  if p_user is null or length(btrim(coalesce(p_body, ''))) = 0 then
    return false;
  end if;
  if p_kind not in ('timesheet_due', 'timesheet_feedback', 'timesheet_paystub') then
    raise exception 'unknown timesheet notice';
  end if;
  if p_once and p_period is not null then
    insert into public.timesheet_reminder_log (user_id, period_id, kind)
    values (p_user, p_period, p_kind)
    on conflict do nothing;
    if not found then
      return false;
    end if;
  end if;
  perform public.rz_notify(p_user, null, left(p_body, 280), p_kind, v_link, 'team');
  select t.id into v_thread
  from public.dm_threads t
  where t.personal_started = true
    and (
      (t.starter_id = p_user and t.owner_id = v_sender)
      or (t.starter_id = v_sender and t.owner_id = p_user)
    )
  order by t.last_at desc
  limit 1;
  if v_thread is not null and v_sender is not null and v_sender <> p_user then
    insert into public.dm_messages (thread_id, sender_id, body)
    values (v_thread, v_sender, left(p_body, 500));
  end if;
  return true;
end $$;

revoke all on function public.timesheet_notify(uuid, uuid, text, text, boolean) from public, anon, authenticated;

create or replace function public.timesheet_remind_due(p_period uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_period public.timesheet_periods;
  v_count integer := 0;
  r record;
begin
  if not public.has_role((select auth.uid()), 'admin') then
    raise exception 'admin only';
  end if;
  select * into v_period from public.timesheet_periods where id = p_period;
  if v_period.id is null then raise exception 'period not found'; end if;
  -- Old closed periods stay quiet. Deploying this function sends nothing by itself.
  if v_period.is_open is false or v_period.pay_date < (current_date - 14) then
    return 0;
  end if;
  for r in
    select distinct ur.user_id
    from public.user_roles ur
    where ur.role in ('employee', 'admin')
      and not exists (
        select 1 from public.timesheets t
        where t.period_id = p_period and t.user_id = ur.user_id
          and t.status in ('submitted', 'approved', 'paid')
      )
  loop
    if public.timesheet_notify(
      r.user_id, p_period, 'timesheet_due',
      'Your timesheet for ' || v_period.label || ' is due. A sentence per block and a short wrap-up is enough.',
      true
    ) then
      v_count := v_count + 1;
    end if;
  end loop;
  return v_count;
end $$;

create or replace function public.timesheet_paystub_notify()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Imported history is already paid or dated in the past. Do not ping those people.
  if new.paid_at is not null then
    return new;
  end if;
  if new.statement_pay_date is not null and new.statement_pay_date < current_date then
    return new;
  end if;
  if new.user_id is not null and new.timesheet_period_id is not null then
    perform public.timesheet_notify(
      new.user_id, new.timesheet_period_id, 'timesheet_paystub',
      'Your paystub is ready in Time and Pay.', true
    );
  end if;
  return new;
end $$;

-- A bad folder name must not throw while storage checks the path.
create or replace function public.timesheet_proof_uuid(p_text text)
returns uuid
language plpgsql
immutable
as $$
begin
  if p_text is null or p_text !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return null;
  end if;
  return p_text::uuid;
end $$;

drop policy if exists timesheet_proofs_read on storage.objects;
create policy timesheet_proofs_read on storage.objects
  for select to authenticated
  using (
    bucket_id = 'timesheet-proofs'
    and public.timesheet_can_read(public.timesheet_proof_uuid((storage.foldername(name))[2]))
  );

drop policy if exists timesheet_proofs_write on storage.objects;
create policy timesheet_proofs_write on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'timesheet-proofs'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and exists (
      select 1 from public.timesheets t
      where t.id = public.timesheet_proof_uuid((storage.foldername(name))[2])
        and t.user_id = (select auth.uid())
        and t.status = 'draft'
    )
  );
