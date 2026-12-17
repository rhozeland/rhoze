-- Team Portal: live request notifications, client pipeline fields, and huddle notes.
-- Lives in supabase/migrations because rz_notifications, intake_requests, releases,
-- and tasks were introduced here. Drizzle stays the home of the payroll tables.

-- Bell rows can say what happened, where to open, and who the note is for.
alter table public.rz_notifications add column if not exists kind text;
alter table public.rz_notifications add column if not exists link text;
alter table public.rz_notifications add column if not exists audience text default 'client';

alter table public.rz_notifications drop constraint if exists rz_notifications_audience_check;
alter table public.rz_notifications add constraint rz_notifications_audience_check
  check (audience in ('client', 'team'));

-- A teammate can own a client project, and a task can point at that project.
alter table public.releases add column if not exists assigned_to uuid;
alter table public.releases add column if not exists priority text default 'normal';
alter table public.releases drop constraint if exists releases_priority_check;
alter table public.releases add constraint releases_priority_check
  check (priority is null or priority in ('low', 'normal', 'high', 'urgent'));

alter table public.tasks add column if not exists release_id uuid references public.releases(id) on delete set null;
create index if not exists tasks_release_id_idx on public.tasks (release_id) where release_id is not null;
create index if not exists releases_assigned_to_idx on public.releases (assigned_to) where assigned_to is not null;

-- New columns are invisible until they are granted. owner_token stays hidden.
grant select (kind, client_status, creator_email, square_customer_id, assigned_to, priority)
  on public.releases to authenticated;

-- The signed-in person can mark their own bell rows read. They still cannot edit anyone else's.
drop policy if exists rz_notifications_update on public.rz_notifications;
create policy rz_notifications_update on public.rz_notifications
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create or replace function public.rz_mark_notifications_read(ids uuid[])
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if (select auth.uid()) is null then raise exception 'sign in required'; end if;
  update public.rz_notifications
  set read_at = now()
  where user_id = (select auth.uid())
    and read_at is null
    and (ids is null or cardinality(ids) = 0 or id = any(ids));
end $$;

revoke all on function public.rz_mark_notifications_read(uuid[]) from public;
grant execute on function public.rz_mark_notifications_read(uuid[]) to authenticated;

-- Richer bell notes. The original 3-argument rz_notify stays for existing callers.
create or replace function public.rz_notify(
  p_user uuid,
  p_release uuid,
  p_body text,
  p_kind text,
  p_link text,
  p_audience text
) returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_user is null or length(btrim(coalesce(p_body, ''))) = 0 then return; end if;
  insert into public.rz_notifications (user_id, release_id, body, kind, link, audience)
  values (
    p_user,
    p_release,
    left(p_body, 280),
    nullif(left(coalesce(p_kind, ''), 40), ''),
    nullif(left(coalesce(p_link, ''), 300), ''),
    case when p_audience in ('client', 'team') then p_audience else 'client' end
  );
end $$;

revoke all on function public.rz_notify(uuid, uuid, text, text, text, text) from public;

-- Status moves notify the client and the teammate who owns the work.
create or replace function public.rz_set_client_status(p_release uuid, p_status text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare v_owner uuid; v_title text; v_assignee uuid;
begin
  if not public.is_team_member((select auth.uid())) then raise exception 'team only'; end if;
  if p_status not in (
    'submitted','in_review','proposal_sent','accepted','deposit_paid','in_production','delivered','complete','paused','cancelled',
    'brief','estimate_sent','deposit_pending','active','completed'
  ) then
    raise exception 'bad status';
  end if;
  update public.releases
  set client_status = p_status
  where id = p_release and kind = 'client'
  returning user_id, title, assigned_to into v_owner, v_title, v_assignee;
  perform public.rz_notify(v_owner, p_release, coalesce(v_title, 'Your project') || ' is now ' || replace(p_status, '_', ' ') || '.');
  if v_assignee is not null and v_assignee is distinct from (select auth.uid()) then
    perform public.rz_notify(
      v_assignee, p_release,
      coalesce(v_title, 'A client project') || ' moved to ' || replace(p_status, '_', ' ') || '.',
      'project_status', '#/projects?tab=pipeline', 'team'
    );
  end if;
  if p_status in ('complete', 'completed') then
    perform public.rz_award_points(v_owner, 'complete_project', p_release::text, 80);
  end if;
end $$;

create or replace function public.rz_assign_client(p_release uuid, p_assignee uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare v_title text;
begin
  if not public.is_team_member((select auth.uid())) then raise exception 'team only'; end if;
  if p_assignee is not null and not public.is_team_member(p_assignee) then
    raise exception 'assignee must be on the team';
  end if;
  update public.releases
  set assigned_to = p_assignee
  where id = p_release and kind = 'client'
  returning title into v_title;
  if v_title is null then raise exception 'not a client project'; end if;
  if p_assignee is not null and p_assignee is distinct from (select auth.uid()) then
    perform public.rz_notify(
      p_assignee, p_release,
      coalesce(v_title, 'A client project') || ' was assigned to you.',
      'project_assigned', '#/projects?tab=pipeline', 'team'
    );
  end if;
end $$;

create or replace function public.rz_set_client_priority(p_release uuid, p_priority text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_team_member((select auth.uid())) then raise exception 'team only'; end if;
  if p_priority not in ('low', 'normal', 'high', 'urgent') then raise exception 'bad priority'; end if;
  update public.releases set priority = p_priority where id = p_release and kind = 'client';
end $$;

-- Accept turns a public request into a client release. Dismiss archives it.
create or replace function public.rz_accept_intake(p_intake uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare v public.intake_requests%rowtype; v_id uuid;
begin
  if not public.is_team_member((select auth.uid())) then raise exception 'team only'; end if;
  select * into v from public.intake_requests where id = p_intake;
  if v.id is null then raise exception 'request not found'; end if;
  v_id := v.release_id;
  if v_id is null then
    insert into public.releases (
      owner_token, user_id, title, creator_name, creator_email, kind, client_status, status, answers, assigned_to, priority
    ) values (
      replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''),
      (select auth.uid()),
      left(coalesce(nullif(btrim(v.contact_name), ''), 'Client project'), 120),
      left(coalesce(v.contact_name, ''), 100),
      left(nullif(btrim(v.contact_email), ''), 200),
      'client',
      'brief',
      'draft',
      jsonb_build_object('source', 'intake', 'intake_id', v.id, 'brief', left(coalesce(v.message, ''), 4000)),
      (select auth.uid()),
      'normal'
    ) returning id into v_id;
  end if;
  update public.intake_requests
  set release_id = v_id, status = 'converted'
  where id = p_intake;
  return v_id;
end $$;

create or replace function public.rz_dismiss_intake(p_intake uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_team_member((select auth.uid())) then raise exception 'team only'; end if;
  update public.intake_requests set status = 'cancelled' where id = p_intake;
  if not found then raise exception 'request not found'; end if;
end $$;

revoke all on function public.rz_assign_client(uuid, uuid) from public;
revoke all on function public.rz_set_client_priority(uuid, text) from public;
revoke all on function public.rz_accept_intake(uuid) from public;
revoke all on function public.rz_dismiss_intake(uuid) from public;
grant execute on function public.rz_assign_client(uuid, uuid) to authenticated;
grant execute on function public.rz_set_client_priority(uuid, text) to authenticated;
grant execute on function public.rz_accept_intake(uuid) to authenticated;
grant execute on function public.rz_dismiss_intake(uuid) to authenticated;

-- Public forms may file a request as "new" so the inbox does not hide it.
drop policy if exists "Anyone submits intake" on public.intake_requests;
create policy "Anyone submits intake" on public.intake_requests
  for insert to anon, authenticated
  with check (
    status in ('pending', 'concierge', 'new')
    and paid_at is null and stripe_session_id is null and stripe_payment_intent_id is null
    and project_id is null and release_id is null and deposit_cents = 0 and total_cents = 0
    and length(contact_name) between 1 and 200
    and length(contact_email) between 3 and 320 and contact_email like '%@%'
    and (contact_phone is null or length(contact_phone) <= 40)
    and (message is null or length(message) <= 10000)
  );

-- One email per new request. The call carries only the public key and the request id;
-- notify-new-request itself checks the request is real and fresh, and sends once per request.
create or replace function public.rz_email_new_request(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  perform net.http_post(
    url := 'https://hdlpvcsxyxirywjkhsui.supabase.co/functions/v1/notify-new-request',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'apikey', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhkbHB2Y3N4eXhpcnl3amtoc3VpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzc0MTAwMzQsImV4cCI6MjA5Mjk4NjAzNH0.mfI7RcFIMUEH3QzxhtYI7Z2gkm-V2VdKAcGaF6p523w',
      'Authorization', 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhkbHB2Y3N4eXhpcnl3amtoc3VpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzc0MTAwMzQsImV4cCI6MjA5Mjk4NjAzNH0.mfI7RcFIMUEH3QzxhtYI7Z2gkm-V2VdKAcGaF6p523w'
    ),
    body := jsonb_build_object('requestId', p_id)
  );
exception when others then
  raise warning 'notify-new-request skipped: %', sqlerrm;
end $$;

revoke all on function public.rz_email_new_request(uuid) from public;

create or replace function public.trg_intake_request_notify()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare admin_id uuid;
begin
  for admin_id in
    select ur.user_id from public.user_roles ur where ur.role = 'admin'
  loop
    perform public.rz_notify(
      admin_id,
      new.release_id,
      'New project request from ' || left(coalesce(nullif(btrim(new.contact_name), ''), 'someone'), 80),
      'project_request',
      '#/projects?tab=inbox&req=' || new.id::text,
      'team'
    );
  end loop;
  begin
    perform public.rz_email_new_request(new.id);
  exception when others then
    raise warning 'project request email skipped: %', sqlerrm;
  end;
  return new;
end $$;

drop trigger if exists trg_intake_request_notify on public.intake_requests;
create trigger trg_intake_request_notify
  after insert on public.intake_requests
  for each row execute function public.trg_intake_request_notify();

-- Huddle notes and the action items that land on each person's matrix.
create table if not exists public.huddles (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  held_at timestamptz not null default now(),
  notes text,
  created_by uuid,
  created_at timestamptz not null default now()
);

create table if not exists public.huddle_items (
  id uuid primary key default gen_random_uuid(),
  huddle_id uuid not null references public.huddles(id) on delete cascade,
  task_id uuid not null references public.tasks(id) on delete cascade
);

create index if not exists huddle_items_huddle_idx on public.huddle_items (huddle_id);

alter table public.huddles enable row level security;
alter table public.huddle_items enable row level security;

drop policy if exists huddles_team_read on public.huddles;
create policy huddles_team_read on public.huddles
  for select to authenticated
  using (public.is_team_member((select auth.uid())));
drop policy if exists huddles_admin_insert on public.huddles;
create policy huddles_admin_insert on public.huddles
  for insert to authenticated
  with check (public.has_role((select auth.uid()), 'admin') and created_by = (select auth.uid()));
drop policy if exists huddles_admin_update on public.huddles;
create policy huddles_admin_update on public.huddles
  for update to authenticated
  using (public.has_role((select auth.uid()), 'admin'))
  with check (public.has_role((select auth.uid()), 'admin'));

drop policy if exists huddle_items_team_read on public.huddle_items;
create policy huddle_items_team_read on public.huddle_items
  for select to authenticated
  using (public.is_team_member((select auth.uid())));
drop policy if exists huddle_items_admin_insert on public.huddle_items;
create policy huddle_items_admin_insert on public.huddle_items
  for insert to authenticated
  with check (public.has_role((select auth.uid()), 'admin'));

grant select, insert, update on public.huddles to authenticated;
grant select, insert on public.huddle_items to authenticated;

-- One save writes the note, each person's task, and their bell ping.
create or replace function public.rz_save_huddle(p_title text, p_notes text, p_items jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_huddle uuid;
  v_item jsonb;
  v_task uuid;
  v_person uuid;
  v_release uuid;
begin
  if not public.has_role((select auth.uid()), 'admin') then raise exception 'admin only'; end if;
  if jsonb_typeof(coalesce(p_items, '[]'::jsonb)) <> 'array' then raise exception 'items must be a list'; end if;
  insert into public.huddles (title, notes, created_by)
  values (left(coalesce(nullif(btrim(p_title), ''), 'Huddle'), 140), left(coalesce(p_notes, ''), 8000), (select auth.uid()))
  returning id into v_huddle;

  for v_item in select value from jsonb_array_elements(p_items) loop
    if length(btrim(coalesce(v_item->>'title', ''))) = 0 then continue; end if;
    v_person := nullif(v_item->>'person_id', '')::uuid;
    v_release := nullif(v_item->>'release_id', '')::uuid;
    if v_person is null then continue; end if;
    insert into public.tasks (owner_id, title, urgent, important, due_date, assigned_to, assigned_by, scope, release_id)
    values (
      v_person,
      left(btrim(v_item->>'title'), 200),
      coalesce((v_item->>'urgent')::boolean, false),
      coalesce((v_item->>'important')::boolean, false),
      nullif(v_item->>'due_date', '')::date,
      v_person,
      (select auth.uid()),
      'personal',
      v_release
    ) returning id into v_task;
    insert into public.huddle_items (huddle_id, task_id) values (v_huddle, v_task);
    perform public.rz_notify(
      v_person, v_release,
      'Huddle action: ' || left(btrim(v_item->>'title'), 200),
      'huddle',
      '#/?person=' || v_person::text,
      'team'
    );
  end loop;
  return v_huddle;
end $$;

revoke all on function public.rz_save_huddle(text, text, jsonb) from public;
grant execute on function public.rz_save_huddle(text, text, jsonb) to authenticated;

-- Live bell, inbox, and pipeline. Ignore the error when the table is already published.
do $$ begin
  alter publication supabase_realtime add table public.rz_notifications;
exception when duplicate_object then null; when others then null;
end $$;
do $$ begin
  alter publication supabase_realtime add table public.releases;
exception when duplicate_object then null; when others then null;
end $$;
do $$ begin
  alter publication supabase_realtime add table public.intake_requests;
exception when duplicate_object then null; when others then null;
end $$;
