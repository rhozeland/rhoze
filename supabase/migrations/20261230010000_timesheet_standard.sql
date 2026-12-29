-- Timesheet standard: project/huddle links, proof, wrap-up, review feedback, closed periods.
-- Additive and safe to re-run. Does not send notifications, email, or rewrite approved sheets.
-- Numbered after 20261229220000 so it does not collide with open PRs #84 and #86.

-- Periods can close without deleting history. Existing open rows stay open until an admin closes them.
alter table public.timesheet_periods add column if not exists closed_at timestamptz;

-- Wrap-up reuses work_summary and next_period_goals. These columns hold the rest of the short recap.
alter table public.timesheets add column if not exists blockers text;
alter table public.timesheets add column if not exists huddle_progress text;
alter table public.timesheets add column if not exists kpi_progress text;
alter table public.timesheets add column if not exists standard_version smallint not null default 0;

-- Each work row can point at a portal project, a huddle objective, or a task.
alter table public.timesheet_entries add column if not exists release_id uuid references public.releases(id) on delete set null;
alter table public.timesheet_entries add column if not exists internal_area text;
alter table public.timesheet_entries add column if not exists huddle_objective_id uuid references public.huddle_objectives(id) on delete set null;
alter table public.timesheet_entries add column if not exists task_id uuid references public.tasks(id) on delete set null;
alter table public.timesheet_entries add column if not exists proof_url text;
alter table public.timesheet_entries add column if not exists drive_url text;
alter table public.timesheet_entries add column if not exists entry_kind text not null default 'routine';

alter table public.timesheet_entries drop constraint if exists timesheet_entries_entry_kind_check;
alter table public.timesheet_entries add constraint timesheet_entries_entry_kind_check
  check (entry_kind in ('routine', 'deliverable'));

alter table public.timesheet_entries drop constraint if exists timesheet_entries_internal_area_check;
alter table public.timesheet_entries add constraint timesheet_entries_internal_area_check
  check (
    internal_area is null or internal_area in (
      'operations', 'marketing', 'development', 'sales', 'hr', 'admin', 'huddle'
    )
  );

create index if not exists timesheet_entries_release_id_idx on public.timesheet_entries (release_id) where release_id is not null;
create index if not exists timesheet_entries_task_id_idx on public.timesheet_entries (task_id) where task_id is not null;

-- Uploaded proof lives in a private bucket. The row is the catalogue; the file is the bytes.
create table if not exists public.timesheet_entry_files (
  id uuid primary key default gen_random_uuid(),
  entry_id uuid not null references public.timesheet_entries(id) on delete cascade,
  timesheet_id uuid not null references public.timesheets(id) on delete cascade,
  user_id uuid not null,
  file_name text not null,
  mime text,
  size_bytes integer,
  storage_path text not null,
  created_at timestamptz not null default now()
);
create index if not exists timesheet_entry_files_entry_idx on public.timesheet_entry_files (entry_id);
create index if not exists timesheet_entry_files_sheet_idx on public.timesheet_entry_files (timesheet_id);

alter table public.timesheet_entry_files enable row level security;

-- Reviewer notes the member can read, and that can ride into the next huddle.
create table if not exists public.timesheet_feedback (
  id uuid primary key default gen_random_uuid(),
  timesheet_id uuid not null references public.timesheets(id) on delete cascade,
  author_id uuid not null,
  body text not null,
  carry_to_huddle boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists timesheet_feedback_sheet_idx on public.timesheet_feedback (timesheet_id, created_at desc);

alter table public.timesheet_feedback enable row level security;

-- One reminder of each kind per person per period, so a due ping cannot fire twice.
create table if not exists public.timesheet_reminder_log (
  user_id uuid not null,
  period_id uuid not null references public.timesheet_periods(id) on delete cascade,
  kind text not null,
  sent_at timestamptz not null default now(),
  primary key (user_id, period_id, kind)
);
alter table public.timesheet_reminder_log enable row level security;

-- True when this signed-in person owns the sheet or is an admin.
create or replace function public.timesheet_can_read(p_timesheet uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.timesheets t
    where t.id = p_timesheet
      and (t.user_id = (select auth.uid()) or public.has_role((select auth.uid()), 'admin'))
  );
$$;

revoke all on function public.timesheet_can_read(uuid) from public;
grant execute on function public.timesheet_can_read(uuid) to authenticated;

drop policy if exists timesheet_entry_files_read on public.timesheet_entry_files;
create policy timesheet_entry_files_read on public.timesheet_entry_files
  for select to authenticated
  using (public.timesheet_can_read(timesheet_id));

drop policy if exists timesheet_entry_files_write on public.timesheet_entry_files;
create policy timesheet_entry_files_write on public.timesheet_entry_files
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and public.timesheet_can_read(timesheet_id)
    and exists (
      select 1 from public.timesheets t
      where t.id = timesheet_id
        and t.user_id = (select auth.uid())
        and t.status = 'draft'
    )
  );

drop policy if exists timesheet_entry_files_delete on public.timesheet_entry_files;
create policy timesheet_entry_files_delete on public.timesheet_entry_files
  for delete to authenticated
  using (
    exists (
      select 1 from public.timesheets t
      where t.id = timesheet_id
        and t.status = 'draft'
        and (t.user_id = (select auth.uid()) or public.has_role((select auth.uid()), 'admin'))
    )
  );

drop policy if exists timesheet_feedback_read on public.timesheet_feedback;
create policy timesheet_feedback_read on public.timesheet_feedback
  for select to authenticated
  using (public.timesheet_can_read(timesheet_id));

drop policy if exists timesheet_feedback_admin_write on public.timesheet_feedback;
create policy timesheet_feedback_admin_write on public.timesheet_feedback
  for insert to authenticated
  with check (
    public.has_role((select auth.uid()), 'admin')
    and author_id = (select auth.uid())
  );

drop policy if exists timesheet_reminder_log_admin on public.timesheet_reminder_log;
create policy timesheet_reminder_log_admin on public.timesheet_reminder_log
  for select to authenticated
  using (public.has_role((select auth.uid()), 'admin') or user_id = (select auth.uid()));

grant select, insert, delete on public.timesheet_entry_files to authenticated;
grant select, insert on public.timesheet_feedback to authenticated;
grant select on public.timesheet_reminder_log to authenticated;
grant all on public.timesheet_entry_files, public.timesheet_feedback, public.timesheet_reminder_log to service_role;

grant select (closed_at) on public.timesheet_periods to authenticated;
grant select (blockers, huddle_progress, kpi_progress, standard_version) on public.timesheets to authenticated;
grant update (blockers, huddle_progress, kpi_progress, standard_version, work_summary, next_period_goals, notes)
  on public.timesheets to authenticated;
grant select (release_id, internal_area, huddle_objective_id, task_id, proof_url, drive_url, entry_kind)
  on public.timesheet_entries to authenticated;
grant update (release_id, internal_area, huddle_objective_id, task_id, proof_url, drive_url, entry_kind)
  on public.timesheet_entries to authenticated;

-- Private proof files. Path is user_id/timesheet_id/entry_id/filename.
insert into storage.buckets (id, name, public)
values ('timesheet-proofs', 'timesheet-proofs', false)
on conflict (id) do nothing;

drop policy if exists timesheet_proofs_read on storage.objects;
create policy timesheet_proofs_read on storage.objects
  for select to authenticated
  using (
    bucket_id = 'timesheet-proofs'
    and public.timesheet_can_read(((storage.foldername(name))[2])::uuid)
  );

drop policy if exists timesheet_proofs_write on storage.objects;
create policy timesheet_proofs_write on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'timesheet-proofs'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and exists (
      select 1 from public.timesheets t
      where t.id = ((storage.foldername(name))[2])::uuid
        and t.user_id = (select auth.uid())
        and t.status = 'draft'
    )
  );

drop policy if exists timesheet_proofs_delete on storage.objects;
create policy timesheet_proofs_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'timesheet-proofs'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or public.has_role((select auth.uid()), 'admin')
    )
  );

-- Bell note, plus a DM when a thread already exists or can be opened as a team note.
-- Never emails. Callers decide when to run this; deploy does not.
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
  if p_user is null or length(btrim(coalesce(p_body, ''))) = 0 then
    return false;
  end if;
  if p_kind not in ('timesheet_due', 'timesheet_feedback', 'timesheet_paystub') then
    raise exception 'unknown timesheet notice';
  end if;

  -- Due reminders are once per person per period. Feedback and paystubs can repeat when a new event happens.
  if p_once and p_period is not null then
    insert into public.timesheet_reminder_log (user_id, period_id, kind)
    values (p_user, p_period, p_kind)
    on conflict do nothing;
    if not found then
      return false;
    end if;
  end if;

  perform public.rz_notify(p_user, null, left(p_body, 280), p_kind, v_link, 'team');

  -- Reuse an existing conversation with this person when one is already open.
  select t.id into v_thread
  from public.dm_threads t
  where t.personal_started = true
    and (
      (t.starter_id = p_user and t.owner_id = v_sender)
      or (t.starter_id = v_sender and t.owner_id = p_user)
      or (t.owner_id = p_user and t.starter_id is not null)
    )
  order by t.last_at desc
  limit 1;

  if v_thread is not null and v_sender is not null and v_sender <> p_user then
    insert into public.dm_messages (thread_id, sender_id, body)
    values (v_thread, v_sender, left(p_body, 500));
  end if;

  return true;
end $$;

revoke all on function public.timesheet_notify(uuid, uuid, text, text, boolean) from public;
grant execute on function public.timesheet_notify(uuid, uuid, text, text, boolean) to authenticated;

-- Admin ping for people who still have a draft near payday. Safe to click twice.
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

  for r in
    select distinct ur.user_id
    from public.user_roles ur
    where ur.role in ('employee', 'admin')
      and not exists (
        select 1 from public.timesheets t
        where t.period_id = p_period
          and t.user_id = ur.user_id
          and t.status in ('submitted', 'approved', 'paid')
      )
  loop
    if public.timesheet_notify(
      r.user_id,
      p_period,
      'timesheet_due',
      'Your timesheet for ' || v_period.label || ' is due. A sentence per block and a short wrap-up is enough.',
      true
    ) then
      v_count := v_count + 1;
    end if;
  end loop;
  return v_count;
end $$;

revoke all on function public.timesheet_remind_due(uuid) from public;
grant execute on function public.timesheet_remind_due(uuid) to authenticated;

-- Close finished periods and keep every timesheet. History stays.
create or replace function public.timesheet_close_periods(p_ids uuid[])
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
begin
  if not public.has_role((select auth.uid()), 'admin') then
    raise exception 'admin only';
  end if;
  update public.timesheet_periods
  set is_open = false,
      closed_at = coalesce(closed_at, now())
  where id = any(p_ids)
    and is_open = true;
  get diagnostics v_count = row_count;
  return v_count;
end $$;

revoke all on function public.timesheet_close_periods(uuid[]) from public;
grant execute on function public.timesheet_close_periods(uuid[]) to authenticated;

-- New submissions must meet the standard. Already approved sheets are left alone.
create or replace function public.timesheet_guard_submit()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_open boolean;
  v_bad integer;
begin
  if new.status = 'submitted' and (old.status is distinct from 'submitted') then
    if old.status = 'approved' then
      return new;
    end if;
    select is_open into v_open from public.timesheet_periods where id = new.period_id;
    if v_open is false then
      raise exception 'This pay period is closed.';
    end if;
    -- Only sheets submitted under the new standard are checked.
    if coalesce(new.standard_version, 0) >= 1 then
      if length(btrim(coalesce(new.work_summary, ''))) < 12
         or length(btrim(coalesce(new.next_period_goals, ''))) < 8
         or length(btrim(coalesce(new.huddle_progress, ''))) < 8
         or length(btrim(coalesce(new.kpi_progress, ''))) < 8 then
        raise exception 'Add a short wrap-up before submitting: highlights, huddle progress, KPIs, and next goals.';
      end if;
      select count(*) into v_bad
      from public.timesheet_entries e
      where e.timesheet_id = new.id
        and (coalesce(e.hours, 0) > 0 or coalesce(e.expense_cents, 0) > 0)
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

drop trigger if exists trg_timesheet_guard_submit on public.timesheets;
create trigger trg_timesheet_guard_submit
  before update on public.timesheets
  for each row execute function public.timesheet_guard_submit();

-- Feedback reaches the member once it is saved. The insert itself is the event; deploy sends nothing.
create or replace function public.timesheet_feedback_notify()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_owner uuid;
  v_period uuid;
begin
  select user_id, period_id into v_owner, v_period from public.timesheets where id = new.timesheet_id;
  if v_owner is not null and v_owner <> new.author_id then
    perform public.timesheet_notify(
      v_owner,
      v_period,
      'timesheet_feedback',
      'Timesheet feedback is ready: ' || left(new.body, 180),
      false
    );
  end if;
  return new;
end $$;

drop trigger if exists trg_timesheet_feedback_notify on public.timesheet_feedback;
create trigger trg_timesheet_feedback_notify
  after insert on public.timesheet_feedback
  for each row execute function public.timesheet_feedback_notify();

-- A generated paystub pings the member once per period.
create or replace function public.timesheet_paystub_notify()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.user_id is not null and new.timesheet_period_id is not null then
    perform public.timesheet_notify(
      new.user_id,
      new.timesheet_period_id,
      'timesheet_paystub',
      'Your paystub is ready in Time & Pay.',
      true
    );
  end if;
  return new;
end $$;

drop trigger if exists trg_timesheet_paystub_notify on public.pay_stubs;
create trigger trg_timesheet_paystub_notify
  after insert on public.pay_stubs
  for each row execute function public.timesheet_paystub_notify();
