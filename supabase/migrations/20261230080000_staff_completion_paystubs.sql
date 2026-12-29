-- Staff profile completion, acknowledgement, and paystub source marks.
-- Idempotent. Safe to apply by hand. Does not send mail or notifications by itself.
-- Rollout happens only when a finance-access holder calls staff_completion_rollout().
-- Numbered after team_member_ids 20261230070000 / drizzle 0071.

-- Legal name lives on the private HR row, not the public display name.
alter table public.profile_hr add column if not exists legal_name text;

-- SIN: T4s need the full number, given privately to the owner.
-- This portal stores only a received flag. Never store a full SIN.
alter table public.payroll_profiles add column if not exists sin_on_file boolean not null default false;

-- Mark imported QuickBooks stubs so history can label them without guessing from amounts.
alter table public.pay_stubs add column if not exists source text;

update public.pay_stubs
set source = 'quickbooks'
where source is null
  and timesheet_period_id is null
  and (
    coalesce(gross_cents, 0) <> 0
    or coalesce(net_cents, 0) <> 0
    or coalesce(gross_amount, 0) <> 0
    or coalesce(net_amount, 0) <> 0
    or period_start is not null
  );

-- Marketing is a team role. Docs and profile reads use this check.
create or replace function public.is_team_member(_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.user_roles
    where user_id = _user_id and role in ('admin', 'employee', 'marketing')
  )
$$;

-- HR is private: the person and finance access only. Ordinary admins keep role tools, not HR.
drop policy if exists profile_hr_read on public.profile_hr;
create policy profile_hr_read on public.profile_hr
  for select to authenticated
  using (user_id = (select auth.uid()) or public.has_finance_access());

drop policy if exists profile_hr_write on public.profile_hr;
create policy profile_hr_write on public.profile_hr
  for all to authenticated
  using (user_id = (select auth.uid()) or public.has_finance_access())
  with check (user_id = (select auth.uid()) or public.has_finance_access());

-- Return type gains legal_name. CREATE OR REPLACE cannot change OUT columns.
drop function if exists public.profile_private(uuid);

create function public.profile_private(p_user uuid)
returns table (
  date_of_birth date,
  phone text,
  address text,
  emergency_contact_name text,
  emergency_contact_relation text,
  emergency_contact_phone text,
  employment_notes text,
  internal_notes text,
  legal_name text
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_self boolean := p_user is not distinct from (select auth.uid());
  v_finance boolean := public.has_finance_access();
  v_admin boolean := public.has_role((select auth.uid()), 'admin');
begin
  if (select auth.uid()) is null then
    raise exception 'sign in required';
  end if;
  -- Other people's HR stays with finance. Admins without finance may still read internal notes.
  if not v_self and not v_finance and not v_admin then
    raise exception 'profile is private';
  end if;
  if not v_self and not v_finance then
    return query
      select null::date, null::text, null::text, null::text, null::text, null::text, null::text,
             n.internal_notes, null::text
      from public.profile_admin_notes n
      where n.user_id = p_user;
    return;
  end if;
  return query
    select h.date_of_birth, h.phone, h.address,
           h.emergency_contact_name, h.emergency_contact_relation, h.emergency_contact_phone,
           h.employment_notes,
           case when v_admin then n.internal_notes else null end,
           h.legal_name
    from public.profile_hr h
    left join public.profile_admin_notes n on n.user_id = h.user_id
    where h.user_id = p_user;
end $$;

-- Current team membership. A person can read their own roles. Listing other
-- members uses team_member_ids(), which any signed-in team member may call.
create or replace function public.staff_is_current_member(p_user uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if (select auth.uid()) is null or p_user is null then
    return false;
  end if;
  if p_user is not distinct from (select auth.uid()) then
    return public.has_role(p_user, 'admin')
        or public.has_role(p_user, 'employee')
        or public.has_role(p_user, 'marketing');
  end if;
  return exists (
    select 1 from public.team_member_ids() t where t.user_id = p_user
  );
end;
$$;

create table if not exists public.staff_completion_campaign (
  version text primary key,
  launched_at timestamptz,
  launched_by uuid references public.profiles(id) on delete set null,
  summary text not null
);

insert into public.staff_completion_campaign (version, summary)
values (
  'portal-2026-12-payroll',
  'Timesheets now follow the new standard. Payroll and paystubs live in the portal. Vacation pay accrues at 4%.'
)
on conflict (version) do nothing;

create table if not exists public.staff_completion_acks (
  user_id uuid not null references public.profiles(id) on delete cascade,
  version text not null references public.staff_completion_campaign(version) on delete cascade,
  agreed_at timestamptz not null default now(),
  primary key (user_id, version)
);

create table if not exists public.staff_completion_rollout_log (
  user_id uuid not null references public.profiles(id) on delete cascade,
  version text not null references public.staff_completion_campaign(version) on delete cascade,
  notified_at timestamptz not null default now(),
  primary key (user_id, version)
);

alter table public.staff_completion_campaign enable row level security;
alter table public.staff_completion_acks enable row level security;
alter table public.staff_completion_rollout_log enable row level security;

drop policy if exists staff_completion_campaign_read on public.staff_completion_campaign;
create policy staff_completion_campaign_read on public.staff_completion_campaign
  for select to authenticated
  using (public.staff_is_current_member((select auth.uid())) or public.has_finance_access());

drop policy if exists staff_completion_acks_read on public.staff_completion_acks;
create policy staff_completion_acks_read on public.staff_completion_acks
  for select to authenticated
  using (user_id = (select auth.uid()) or public.has_finance_access());

drop policy if exists staff_completion_rollout_read on public.staff_completion_rollout_log;
create policy staff_completion_rollout_read on public.staff_completion_rollout_log
  for select to authenticated
  using (user_id = (select auth.uid()) or public.has_finance_access());

revoke all on public.staff_completion_campaign from anon, public;
revoke all on public.staff_completion_acks from anon, public;
revoke all on public.staff_completion_rollout_log from anon, public;
grant select on public.staff_completion_campaign to authenticated;
grant select on public.staff_completion_acks to authenticated;
grant select on public.staff_completion_rollout_log to authenticated;

-- Missing details the staff member fills. Never returns SIN digits.
-- Job title, start date, and work type are admin-filled and live in staff_admin_missing_fields.
create or replace function public.staff_missing_fields(p_user uuid)
returns text[]
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_missing text[] := '{}';
  v_address text;
  v_phone text;
  v_dob date;
  v_ec_name text;
  v_ec_relation text;
  v_ec_phone text;
  v_pay_email text;
  v_pay_method text;
  v_sin_on_file boolean;
  v_sin_last4 text;
begin
  select h.address, h.phone, h.date_of_birth, h.emergency_contact_name, h.emergency_contact_relation, h.emergency_contact_phone
    into v_address, v_phone, v_dob, v_ec_name, v_ec_relation, v_ec_phone
  from public.profile_hr h where h.user_id = p_user;
  select pp.payment_email, pp.payment_method, pp.sin_on_file, pp.sin_last4
    into v_pay_email, v_pay_method, v_sin_on_file, v_sin_last4
  from public.payroll_profiles pp where pp.user_id = p_user;

  if length(btrim(coalesce(v_address, ''))) = 0 then
    v_missing := v_missing || 'address';
  end if;
  if length(btrim(coalesce(v_phone, ''))) = 0 then
    v_missing := v_missing || 'phone';
  end if;
  if v_dob is null then
    v_missing := v_missing || 'date_of_birth';
  end if;
  if length(btrim(coalesce(v_ec_name, ''))) = 0
     or length(btrim(coalesce(v_ec_relation, ''))) = 0
     or length(btrim(coalesce(v_ec_phone, ''))) = 0 then
    v_missing := v_missing || 'emergency_contact';
  end if;
  if length(btrim(coalesce(v_pay_method, ''))) = 0 then
    v_missing := v_missing || 'payment_method';
  end if;
  if length(btrim(coalesce(v_pay_email, ''))) = 0 then
    v_missing := v_missing || 'payment_email';
  end if;
  -- On file means finance marked the privately given SIN as received. Digits never leave this function.
  if not coalesce(v_sin_on_file, false) then
    v_missing := v_missing || 'sin_on_file';
  end if;
  return v_missing;
end $$;

-- Admin-owned employment fields. Shown on the finance completion roster, not asked of staff.
create or replace function public.staff_admin_missing_fields(p_user uuid)
returns text[]
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_missing text[] := '{}';
  v_title text;
  v_started date;
  v_work text;
begin
  select p.job_title, p.started_at, p.work_type
    into v_title, v_started, v_work
  from public.profiles p where p.id = p_user;
  if length(btrim(coalesce(v_title, ''))) = 0 then
    v_missing := v_missing || 'job_title';
  end if;
  if v_started is null then
    v_missing := v_missing || 'started_at';
  end if;
  if length(btrim(coalesce(v_work, ''))) = 0 then
    v_missing := v_missing || 'work_type';
  end if;
  return v_missing;
end $$;

create or replace function public.staff_my_completion()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_uid uuid := (select auth.uid());
  v_campaign public.staff_completion_campaign;
  v_acked timestamptz;
  v_notified timestamptz;
begin
  if v_uid is null then
    raise exception 'sign in required';
  end if;
  if not public.staff_is_current_member(v_uid) then
    return jsonb_build_object('eligible', false);
  end if;
  select * into v_campaign
  from public.staff_completion_campaign
  where launched_at is not null
  order by launched_at desc
  limit 1;
  if v_campaign.version is null then
    return jsonb_build_object('eligible', true, 'launched', false);
  end if;
  select agreed_at into v_acked
  from public.staff_completion_acks
  where user_id = v_uid and version = v_campaign.version;
  select notified_at into v_notified
  from public.staff_completion_rollout_log
  where user_id = v_uid and version = v_campaign.version;
  return jsonb_build_object(
    'eligible', true,
    'launched', true,
    'version', v_campaign.version,
    'summary', v_campaign.summary,
    'missing', to_jsonb(public.staff_missing_fields(v_uid)),
    'agreed_at', v_acked,
    'notified_at', v_notified
  );
end $$;

create or replace function public.staff_completion_ack(p_version text)
returns timestamptz
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := (select auth.uid());
  v_when timestamptz;
begin
  if v_uid is null then raise exception 'sign in required'; end if;
  if not public.staff_is_current_member(v_uid) then
    raise exception 'team members only';
  end if;
  if not exists (
    select 1 from public.staff_completion_campaign
    where version = p_version and launched_at is not null
  ) then
    raise exception 'this update is not open yet';
  end if;
  insert into public.staff_completion_acks (user_id, version, agreed_at)
  values (v_uid, p_version, now())
  on conflict (user_id, version) do update
    set agreed_at = public.staff_completion_acks.agreed_at
  returning agreed_at into v_when;
  return v_when;
end $$;

-- Finance roster: staff gaps, admin gaps, and agreement. No SIN digits, no addresses.
drop function if exists public.staff_completion_roster();
create or replace function public.staff_completion_roster()
returns table (
  user_id uuid,
  display_name text,
  missing text[],
  admin_missing text[],
  profile_complete boolean,
  agreed_at timestamptz,
  notified_at timestamptz,
  version text
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_version text;
begin
  if not public.has_finance_access() then
    raise exception 'finance access required';
  end if;
  select c.version into v_version
  from public.staff_completion_campaign c
  order by c.launched_at desc nulls last
  limit 1;
  return query
    select p.id,
           coalesce(nullif(btrim(p.display_name), ''), p.email, 'Team member'),
           public.staff_missing_fields(p.id),
           public.staff_admin_missing_fields(p.id),
           coalesce(array_length(public.staff_missing_fields(p.id), 1), 0) = 0,
           a.agreed_at,
           l.notified_at,
           v_version
    from public.team_member_ids() t
    join public.profiles p on p.id = t.user_id
    left join public.staff_completion_acks a on a.user_id = p.id and a.version = v_version
    left join public.staff_completion_rollout_log l on l.user_id = p.id and l.version = v_version
    order by 2;
end $$;

-- Reuse the existing bell and DM tables. Never put SIN or HR values in the message.
create or replace function public.staff_completion_notify(p_user uuid, p_sender uuid, p_body text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_thread uuid;
  v_slug text;
  v_name text;
begin
  perform public.rz_notify(p_user, null, left(p_body, 280), 'staff_completion', '/settings?tab=personal', 'team');

  select t.id into v_thread
  from public.dm_threads t
  where t.personal_started = true
    and (
      (t.starter_id = p_user and t.owner_id = p_sender)
      or (t.starter_id = p_sender and t.owner_id = p_user)
    )
  order by t.last_at desc
  limit 1;

  if v_thread is null and p_sender is not null and p_sender <> p_user then
    select coalesce(nullif(btrim(p.display_name), ''), 'Team member') into v_name
    from public.profiles p where p.id = p_user;
    -- Keep the existing creator/brand thread shape so Messages can open it.
    v_slug := 'team-' || left(replace(p_user::text, '-', ''), 12);
    insert into public.dm_threads (starter_id, owner_id, profile_kind, profile_slug, profile_name, personal_started)
    values (p_user, p_sender, 'creator', v_slug, coalesce(v_name, 'Team member'), true)
    on conflict (starter_id, profile_kind, profile_slug) do update
      set owner_id = coalesce(public.dm_threads.owner_id, excluded.owner_id),
          personal_started = true,
          last_at = now()
    returning id into v_thread;
  end if;

  if v_thread is not null and p_sender is not null and p_sender <> p_user then
    insert into public.dm_messages (thread_id, sender_id, body)
    values (v_thread, p_sender, left(p_body, 500));
    update public.dm_threads set last_at = now() where id = v_thread;
  end if;
end $$;

-- One finance action. Safe to click twice: each person is logged once per version.
create or replace function public.staff_completion_rollout()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sender uuid := (select auth.uid());
  v_version text := 'portal-2026-12-payroll';
  v_body text := 'There are new changes in the team portal. Please update any missing profile details, then confirm you understand and agree.';
  v_count integer := 0;
  v_user uuid;
begin
  if v_sender is null or not public.has_finance_access() then
    raise exception 'finance access required';
  end if;

  update public.staff_completion_campaign
  set launched_at = coalesce(launched_at, now()),
      launched_by = coalesce(launched_by, v_sender)
  where version = v_version;

  for v_user in
    select t.user_id from public.team_member_ids() t
  loop
    insert into public.staff_completion_rollout_log (user_id, version)
    values (v_user, v_version)
    on conflict do nothing;
    if found then
      perform public.staff_completion_notify(v_user, v_sender, v_body);
      v_count := v_count + 1;
    end if;
  end loop;
  return v_count;
end $$;

-- A person may save their own payment email and method. Finance still owns rates.
create or replace function public.payroll_save_my_pay_details(p_payment_email text, p_payment_method text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := (select auth.uid());
  v_email text := nullif(btrim(coalesce(p_payment_email, '')), '');
  v_method text := nullif(btrim(coalesce(p_payment_method, '')), '');
begin
  if v_uid is null then raise exception 'sign in required'; end if;
  if not public.staff_is_current_member(v_uid) then
    raise exception 'team members only';
  end if;
  if v_email is not null and v_email !~* '^[^@]+@[^@]+\.[^@]+$' then
    raise exception 'enter a valid payment email';
  end if;
  insert into public.payroll_profiles (user_id, payment_email, payment_method)
  values (v_uid, v_email, v_method)
  on conflict (user_id) do update
    set payment_email = coalesce(excluded.payment_email, public.payroll_profiles.payment_email),
        payment_method = coalesce(excluded.payment_method, public.payroll_profiles.payment_method),
        updated_at = now();
end $$;

create or replace function public.payroll_save_my_payment_email(p_payment_email text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.payroll_save_my_pay_details(p_payment_email, null);
end $$;

-- Keep last-4 SIN writes marking the provided flag. Full SIN is still rejected.
create or replace function public.payroll_save_my_setup(
  p_worker_type text, p_province text, p_td1_federal_cents bigint, p_td1_provincial_cents bigint,
  p_extra_tax_cents bigint, p_sin_last4 text)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Sign in first'; end if;
  if not public.staff_is_current_member(uid) then raise exception 'Team members only'; end if;
  if p_worker_type not in ('employee','contractor') then raise exception 'Pick employee or contractor'; end if;
  if p_province not in ('ON','BC','AB','QC') then raise exception 'Pick a province'; end if;
  if p_td1_federal_cents < 0 or p_td1_provincial_cents < 0 or p_extra_tax_cents < 0
     or p_td1_federal_cents > 100000000 or p_td1_provincial_cents > 100000000 or p_extra_tax_cents > 1000000 then
    raise exception 'Amounts look wrong'; end if;
  if p_sin_last4 is not null and p_sin_last4 !~ '^[0-9]{4}$' then raise exception 'Enter the last 4 digits only'; end if;
  insert into public.payroll_profiles(user_id, worker_type, province, td1_federal_cents, td1_provincial_cents, extra_tax_cents, sin_last4)
  values (uid, p_worker_type, p_province, p_td1_federal_cents, p_td1_provincial_cents, p_extra_tax_cents, null)
  on conflict (user_id) do update set worker_type=excluded.worker_type, province=excluded.province,
    td1_federal_cents=excluded.td1_federal_cents, td1_provincial_cents=excluded.td1_provincial_cents,
    extra_tax_cents=excluded.extra_tax_cents,
    updated_at=now();
end $$;

-- Finance marks that the owner received the full SIN. The number itself is never stored.
create or replace function public.payroll_mark_sin_received(p_user uuid, p_received boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if (select auth.uid()) is null or not public.has_finance_access() then
    raise exception 'finance access required';
  end if;
  insert into public.payroll_profiles (user_id, sin_on_file)
  values (p_user, coalesce(p_received, false))
  on conflict (user_id) do update
    set sin_on_file = coalesce(p_received, false),
        updated_at = now();
end $$;

revoke all on function public.staff_is_current_member(uuid) from public, anon;
revoke all on function public.staff_missing_fields(uuid) from public, anon, authenticated;
revoke all on function public.staff_admin_missing_fields(uuid) from public, anon, authenticated;
revoke all on function public.staff_my_completion() from public, anon;
revoke all on function public.staff_completion_ack(text) from public, anon;
revoke all on function public.staff_completion_roster() from public, anon;
revoke all on function public.staff_completion_notify(uuid, uuid, text) from public, anon, authenticated;
revoke all on function public.staff_completion_rollout() from public, anon;
revoke all on function public.payroll_save_my_payment_email(text) from public, anon;
revoke all on function public.payroll_save_my_pay_details(text, text) from public, anon;
revoke all on function public.payroll_save_my_setup(text,text,bigint,bigint,bigint,text) from public, anon;
revoke all on function public.payroll_mark_sin_received(uuid, boolean) from public, anon;
revoke all on function public.profile_private(uuid) from public, anon;
revoke all on function public.is_team_member(uuid) from public, anon;

grant execute on function public.staff_my_completion() to authenticated;
grant execute on function public.staff_completion_ack(text) to authenticated;
grant execute on function public.staff_completion_roster() to authenticated;
grant execute on function public.staff_completion_rollout() to authenticated;
grant execute on function public.payroll_save_my_payment_email(text) to authenticated;
grant execute on function public.payroll_save_my_pay_details(text, text) to authenticated;
grant execute on function public.payroll_save_my_setup(text,text,bigint,bigint,bigint,text) to authenticated;
grant execute on function public.payroll_mark_sin_received(uuid, boolean) to authenticated;
grant execute on function public.profile_private(uuid) to authenticated;
grant execute on function public.staff_is_current_member(uuid) to authenticated;
grant execute on function public.is_team_member(uuid) to authenticated;
