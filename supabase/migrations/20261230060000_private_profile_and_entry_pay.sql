-- Table-level GRANT ALL makes column REVOKE useless. Move private fields off the shared rows.
-- Idempotent. Does not send mail. Does not change production by itself.
-- Numbered after payroll launch fixes 20261230050000.

create table if not exists public.profile_hr (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  date_of_birth date,
  phone text,
  address text,
  emergency_contact_name text,
  emergency_contact_relation text,
  emergency_contact_phone text,
  employment_notes text,
  internal_notes text,
  updated_at timestamptz not null default now()
);

alter table public.profile_hr enable row level security;

drop policy if exists profile_hr_read on public.profile_hr;
create policy profile_hr_read on public.profile_hr
  for select to authenticated
  using (user_id = (select auth.uid()) or public.has_role((select auth.uid()), 'admin'));

drop policy if exists profile_hr_write on public.profile_hr;
create policy profile_hr_write on public.profile_hr
  for all to authenticated
  using (user_id = (select auth.uid()) or public.has_role((select auth.uid()), 'admin'))
  with check (user_id = (select auth.uid()) or public.has_role((select auth.uid()), 'admin'));

-- Copy only while the old columns still exist, so a re-run stays safe.
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles' and column_name = 'date_of_birth'
  ) then
    insert into public.profile_hr (
      user_id, date_of_birth, phone, address,
      emergency_contact_name, emergency_contact_relation, emergency_contact_phone,
      employment_notes, internal_notes
    )
    select id, date_of_birth, phone, address,
           emergency_contact_name, emergency_contact_relation, emergency_contact_phone,
           employment_notes, internal_notes
    from public.profiles
    on conflict (user_id) do update set
      date_of_birth = coalesce(public.profile_hr.date_of_birth, excluded.date_of_birth),
      phone = coalesce(public.profile_hr.phone, excluded.phone),
      address = coalesce(public.profile_hr.address, excluded.address),
      emergency_contact_name = coalesce(public.profile_hr.emergency_contact_name, excluded.emergency_contact_name),
      emergency_contact_relation = coalesce(public.profile_hr.emergency_contact_relation, excluded.emergency_contact_relation),
      emergency_contact_phone = coalesce(public.profile_hr.emergency_contact_phone, excluded.emergency_contact_phone),
      employment_notes = coalesce(public.profile_hr.employment_notes, excluded.employment_notes),
      internal_notes = coalesce(public.profile_hr.internal_notes, excluded.internal_notes);
  end if;
end $$;

alter table public.profiles drop column if exists date_of_birth;
alter table public.profiles drop column if exists phone;
alter table public.profiles drop column if exists address;
alter table public.profiles drop column if exists emergency_contact_name;
alter table public.profiles drop column if exists emergency_contact_relation;
alter table public.profiles drop column if exists emergency_contact_phone;
alter table public.profiles drop column if exists employment_notes;
alter table public.profiles drop column if exists internal_notes;

-- Pay columns were cleared earlier. Drop them so select('*') cannot bring a rewritten value back.
alter table public.profiles drop column if exists hourly_rate_cents;
alter table public.profiles drop column if exists wage;
alter table public.profiles drop column if exists payment_method;
alter table public.profiles drop column if exists payment_email;

create table if not exists public.timesheet_entry_pay (
  entry_id uuid primary key references public.timesheet_entries(id) on delete cascade,
  rate_amount_cents integer not null default 0,
  expense_cents integer not null default 0
);

alter table public.timesheet_entry_pay enable row level security;

drop policy if exists timesheet_entry_pay_read on public.timesheet_entry_pay;
create policy timesheet_entry_pay_read on public.timesheet_entry_pay
  for select to authenticated
  using (
    public.has_finance_access()
    or exists (
      select 1 from public.timesheet_entries e
      join public.timesheets t on t.id = e.timesheet_id
      where e.id = timesheet_entry_pay.entry_id
        and t.user_id = (select auth.uid())
    )
  );

drop policy if exists timesheet_entry_pay_write on public.timesheet_entry_pay;
create policy timesheet_entry_pay_write on public.timesheet_entry_pay
  for all to authenticated
  using (
    public.has_finance_access()
    or exists (
      select 1 from public.timesheet_entries e
      join public.timesheets t on t.id = e.timesheet_id
      where e.id = timesheet_entry_pay.entry_id
        and t.user_id = (select auth.uid())
    )
  )
  with check (
    public.has_finance_access()
    or exists (
      select 1 from public.timesheet_entries e
      join public.timesheets t on t.id = e.timesheet_id
      where e.id = timesheet_entry_pay.entry_id
        and t.user_id = (select auth.uid())
    )
  );

do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'timesheet_entries' and column_name = 'rate_amount_cents'
  ) then
    insert into public.timesheet_entry_pay (entry_id, rate_amount_cents, expense_cents)
    select id, coalesce(rate_amount_cents, 0), coalesce(expense_cents, 0)
    from public.timesheet_entries
    on conflict (entry_id) do nothing;
  end if;
end $$;

alter table public.timesheet_entries drop column if exists rate_amount_cents;
alter table public.timesheet_entries drop column if exists expense_cents;

-- Anon does not need the staff profile table. Public pages read creator_directory.
revoke all on public.profiles from anon;
revoke all on public.timesheet_entries from anon;
revoke all on public.profile_hr from anon;
revoke all on public.timesheet_entry_pay from anon;
grant select, insert, update, delete on public.profile_hr to authenticated;
grant select, insert, update, delete on public.timesheet_entry_pay to authenticated;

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
  return query
    select h.date_of_birth, h.phone, h.address,
           h.emergency_contact_name, h.emergency_contact_relation, h.emergency_contact_phone,
           h.employment_notes,
           case when v_admin then n.internal_notes else null end
    from public.profile_hr h
    left join public.profile_admin_notes n on n.user_id = h.user_id
    where h.user_id = p_user;
end $$;

-- Internal notes are admin-only. A person must not read or rewrite their own row.
create table if not exists public.profile_admin_notes (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  internal_notes text,
  updated_at timestamptz not null default now()
);
alter table public.profile_admin_notes enable row level security;
drop policy if exists profile_admin_notes_admin on public.profile_admin_notes;
create policy profile_admin_notes_admin on public.profile_admin_notes
  for all to authenticated
  using (public.has_role((select auth.uid()), 'admin'))
  with check (public.has_role((select auth.uid()), 'admin'));
revoke all on public.profile_admin_notes from anon;
grant select, insert, update, delete on public.profile_admin_notes to authenticated;

do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'profile_hr' and column_name = 'internal_notes'
  ) then
    insert into public.profile_admin_notes (user_id, internal_notes)
    select user_id, internal_notes from public.profile_hr
    where internal_notes is not null
    on conflict (user_id) do update
      set internal_notes = coalesce(public.profile_admin_notes.internal_notes, excluded.internal_notes);
  end if;
end $$;

alter table public.profile_hr drop column if exists internal_notes;

-- Live signup still calls this. Keep the signature and return type. The old rate column is gone.
create or replace function public.my_profile(p_kind text default null, p_name text default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare _uid uuid := auth.uid(); _slug text; _name text; _photo text; _rate int; _bio text; _web text; _sup boolean;
begin
  if _uid is null then raise exception 'sign in required'; end if;
  select slug into _slug from brand_profiles where user_id = _uid order by created_at limit 1;
  if _slug is not null then return jsonb_build_object('kind','brand','slug',_slug); end if;
  select slug into _slug from creator_directory where user_id = _uid order by created_at limit 1;
  if _slug is not null then return jsonb_build_object('kind','creator','slug',_slug); end if;
  if p_kind is null then return null; end if;
  select coalesce(nullif(trim(alias),''), nullif(trim(display_name),''), split_part(email,'@',1)), avatar_url, bio, coalesce(website, portfolio_url)
    into _name, _photo, _bio, _web from profiles where id = _uid;
  _rate := null;
  _name := left(coalesce(nullif(trim(p_name),''), _name, 'New member'), 100);
  if p_kind = 'brand' then
    _slug := rz_slugify(_name);
    if _slug = '' or exists (select 1 from brand_profiles where slug = _slug and user_id is distinct from _uid) then
      _slug := _slug || '-' || left(replace(_uid::text,'-',''),6);
    end if;
    insert into brand_profiles (slug, name, logo_url, bio, user_id) values (_slug, _name, _photo, _bio, _uid);
    return jsonb_build_object('kind','brand','slug',_slug);
  elsif p_kind in ('creator','artist','supporter','fan') then
    _sup := p_kind in ('supporter','fan');
    insert into creator_directory (display_name, photo_url, hourly_rate_cents, bio, website_url, user_id, approved, disciplines, membership_tier, account_kind)
    values (_name, _photo, case when _sup then null else _rate end, _bio, _web, _uid, true, '{}', 'Spark', case when _sup then 'supporter' else 'artist' end) returning slug into _slug;
    return jsonb_build_object('kind','creator','slug',_slug);
  end if;
  raise exception 'bad kind';
end $$;

drop function if exists public.timesheet_entry_pay(uuid);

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
    select e.id, coalesce(p.rate_amount_cents, 0), coalesce(p.expense_cents, 0)
    from public.timesheet_entries e
    join public.timesheets t on t.id = e.timesheet_id
    left join public.timesheet_entry_pay p on p.entry_id = e.id
    where e.timesheet_id = any(p_sheet_ids)
      and (t.user_id = (select auth.uid()) or public.has_finance_access());
end $$;

-- New rows get a pay record. The employee rate comes from payroll.
create or replace function public.timesheet_entry_pay_seed()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_owner uuid;
  v_rate integer := 0;
begin
  select user_id into v_owner from public.timesheets where id = new.timesheet_id;
  if new.work_type = 'specialist' then
    v_rate := 3000;
  elsif new.work_type = 'reimbursement' then
    v_rate := 0;
  else
    select coalesce(hourly_rate_cents, 0) into v_rate from public.payroll_profiles where user_id = v_owner;
  end if;
  insert into public.timesheet_entry_pay (entry_id, rate_amount_cents, expense_cents)
  values (new.id, coalesce(v_rate, 0), 0)
  on conflict (entry_id) do nothing;
  return new;
end $$;

drop trigger if exists trg_timesheet_entry_pay_seed on public.timesheet_entries;
create trigger trg_timesheet_entry_pay_seed
  after insert on public.timesheet_entries
  for each row execute function public.timesheet_entry_pay_seed();

-- Employees may change their own expense. Only finance may change a rate.
-- A non-finance admin can edit hours on the entry row without touching this table.
create or replace function public.timesheet_entry_pay_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_owner uuid;
  v_type text;
  v_rate integer;
begin
  if (select auth.uid()) is null or public.has_finance_access() then
    return new;
  end if;
  select t.user_id, e.work_type into v_owner, v_type
  from public.timesheet_entries e
  join public.timesheets t on t.id = e.timesheet_id
  where e.id = new.entry_id;
  if v_owner is distinct from (select auth.uid()) then
    raise exception 'pay is private';
  end if;
  if v_type = 'specialist' then
    new.rate_amount_cents := 3000;
  elsif v_type = 'reimbursement' then
    new.rate_amount_cents := 0;
  else
    select coalesce(hourly_rate_cents, 0) into v_rate from public.payroll_profiles where user_id = v_owner;
    new.rate_amount_cents := coalesce(v_rate, 0);
  end if;
  return new;
end $$;

drop trigger if exists trg_timesheet_entry_pay_guard on public.timesheet_entries;
drop trigger if exists trg_timesheet_entry_rate_guard on public.timesheet_entries;
drop trigger if exists trg_timesheet_entry_pay_guard on public.timesheet_entry_pay;
create trigger trg_timesheet_entry_pay_guard
  before insert or update on public.timesheet_entry_pay
  for each row execute function public.timesheet_entry_pay_guard();

-- Submit checks read expenses from the private pay table.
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
      left join public.timesheet_entry_pay p on p.entry_id = e.id
      where e.timesheet_id = new.id
        and (coalesce(e.hours, 0) > 0 or coalesce(p.expense_cents, 0) > 0)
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
