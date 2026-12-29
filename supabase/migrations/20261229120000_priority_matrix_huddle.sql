-- Priority matrix: huddle roster, idempotent huddle save, and a separate recap send.
-- Additive and safe to re-run. Does not send email.

-- People who sit in the Monday huddle. Dashboard tabs read this list, not every active profile.
create table if not exists public.huddle_roster (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  sort_order integer not null default 100,
  active boolean not null default true,
  added_by uuid,
  created_at timestamptz not null default now()
);

alter table public.huddle_roster enable row level security;

drop policy if exists huddle_roster_team_read on public.huddle_roster;
create policy huddle_roster_team_read on public.huddle_roster
  for select to authenticated
  using (public.is_team_member((select auth.uid())));

drop policy if exists huddle_roster_admin_insert on public.huddle_roster;
create policy huddle_roster_admin_insert on public.huddle_roster
  for insert to authenticated
  with check (public.has_role((select auth.uid()), 'admin'));

drop policy if exists huddle_roster_admin_update on public.huddle_roster;
create policy huddle_roster_admin_update on public.huddle_roster
  for update to authenticated
  using (public.has_role((select auth.uid()), 'admin'))
  with check (public.has_role((select auth.uid()), 'admin'));

drop policy if exists huddle_roster_admin_delete on public.huddle_roster;
create policy huddle_roster_admin_delete on public.huddle_roster
  for delete to authenticated
  using (public.has_role((select auth.uid()), 'admin'));

grant select, insert, update, delete on public.huddle_roster to authenticated;
grant all on public.huddle_roster to service_role;

-- Seed the current huddle team. Skip a row when that profile is not in this database.
insert into public.huddle_roster (user_id, sort_order, active)
select v.user_id, v.sort_order, true
from (
  values
    ('f977d22a-5f02-420d-8b78-669130029a4a'::uuid, 1),
    ('8aa9d955-acb7-4588-894b-124ace3fe6eb'::uuid, 2),
    ('381a1685-94fb-4168-b30a-d0b12bc59437'::uuid, 3),
    ('0031edd3-b357-430a-9304-bd1c74b74a48'::uuid, 4)
) as v(user_id, sort_order)
where exists (select 1 from public.profiles p where p.id = v.user_id)
on conflict (user_id) do nothing;

-- One huddle per source notes document. Re-saving the same document updates in place.
alter table public.huddles add column if not exists source_doc_id text;
alter table public.huddles add column if not exists decisions text;
alter table public.huddles add column if not exists notes_url text;
alter table public.huddles add column if not exists recap_requested_at timestamptz;
alter table public.huddles add column if not exists recap_sent_at timestamptz;

create unique index if not exists huddles_source_doc_id_uidx
  on public.huddles (source_doc_id)
  where source_doc_id is not null;

alter table public.huddle_items add column if not exists source_key text;
-- Drop duplicate links before the unique index, so a re-run of an old save cannot block this migration.
delete from public.huddle_items a
using public.huddle_items b
where a.huddle_id = b.huddle_id
  and a.task_id = b.task_id
  and a.id > b.id;
create unique index if not exists huddle_items_huddle_task_uidx
  on public.huddle_items (huddle_id, task_id);
create unique index if not exists huddle_items_source_key_uidx
  on public.huddle_items (huddle_id, source_key)
  where source_key is not null;

-- Board cards remember which huddle they belong to, and whether they are new or carried over.
alter table public.tasks add column if not exists huddle_id uuid references public.huddles(id) on delete set null;
alter table public.tasks add column if not exists huddle_origin text;
alter table public.tasks add column if not exists source_key text;
alter table public.tasks add column if not exists completed_at timestamptz;

alter table public.tasks drop constraint if exists tasks_huddle_origin_check;
alter table public.tasks add constraint tasks_huddle_origin_check
  check (huddle_origin is null or huddle_origin in ('new', 'carried'));

create index if not exists tasks_huddle_id_idx on public.tasks (huddle_id) where huddle_id is not null;
create unique index if not exists tasks_owner_source_key_uidx
  on public.tasks (owner_id, source_key)
  where source_key is not null;

-- One recap email per huddle and recipient. A retry skips anyone already marked sent.
create table if not exists public.huddle_recap_sends (
  id uuid primary key default gen_random_uuid(),
  huddle_id uuid not null references public.huddles(id) on delete cascade,
  recipient_email text not null,
  recipient_kind text not null default 'person',
  person_id uuid,
  status text not null default 'sent',
  error text,
  sent_at timestamptz not null default now(),
  unique (huddle_id, recipient_email)
);

alter table public.huddle_recap_sends drop constraint if exists huddle_recap_sends_kind_check;
alter table public.huddle_recap_sends add constraint huddle_recap_sends_kind_check
  check (recipient_kind in ('person', 'team'));
alter table public.huddle_recap_sends drop constraint if exists huddle_recap_sends_status_check;
alter table public.huddle_recap_sends add constraint huddle_recap_sends_status_check
  check (status in ('sent', 'failed', 'skipped'));

alter table public.huddle_recap_sends enable row level security;

drop policy if exists huddle_recap_sends_admin_read on public.huddle_recap_sends;
create policy huddle_recap_sends_admin_read on public.huddle_recap_sends
  for select to authenticated
  using (public.has_role((select auth.uid()), 'admin'));

grant select on public.huddle_recap_sends to authenticated;
grant all on public.huddle_recap_sends to service_role;

grant select (source_doc_id, decisions, notes_url, recap_requested_at, recap_sent_at) on public.huddles to authenticated;
grant select (source_key) on public.huddle_items to authenticated;
grant select (huddle_id, huddle_origin, source_key, completed_at) on public.tasks to authenticated;

-- Shared writer used by the portal save and the notes-document save.
create or replace function public.rz_write_huddle(
  p_source_doc_id text,
  p_title text,
  p_held_at timestamptz,
  p_decisions text,
  p_notes text,
  p_notes_url text,
  p_items jsonb,
  p_actor uuid
) returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_huddle uuid;
  v_existing boolean := false;
  v_item jsonb;
  v_task uuid;
  v_person uuid;
  v_release uuid;
  v_title text;
  v_key text;
  v_urgent boolean;
  v_important boolean;
  v_due date;
  v_quad text;
  v_created boolean;
begin
  if jsonb_typeof(coalesce(p_items, '[]'::jsonb)) <> 'array' then
    raise exception 'items must be a list';
  end if;

  if nullif(btrim(coalesce(p_source_doc_id, '')), '') is not null then
    select id into v_huddle
    from public.huddles
    where source_doc_id = btrim(p_source_doc_id);
    if v_huddle is not null then
      v_existing := true;
      update public.huddles
      set title = left(coalesce(nullif(btrim(p_title), ''), title), 140),
          held_at = coalesce(p_held_at, held_at),
          decisions = left(coalesce(p_decisions, decisions, ''), 8000),
          notes = left(coalesce(p_notes, notes, ''), 8000),
          notes_url = nullif(left(coalesce(p_notes_url, notes_url, ''), 500), '')
      where id = v_huddle;
    end if;
  end if;

  if v_huddle is null then
    insert into public.huddles (title, notes, decisions, notes_url, source_doc_id, held_at, created_by)
    values (
      left(coalesce(nullif(btrim(p_title), ''), 'Huddle recap'), 140),
      left(coalesce(p_notes, ''), 8000),
      left(coalesce(p_decisions, p_notes, ''), 8000),
      nullif(left(coalesce(p_notes_url, ''), 500), ''),
      nullif(btrim(coalesce(p_source_doc_id, '')), ''),
      coalesce(p_held_at, now()),
      p_actor
    )
    returning id into v_huddle;
  end if;

  for v_item in select value from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) loop
    v_title := left(btrim(coalesce(v_item->>'title', '')), 200);
    if length(v_title) = 0 then continue; end if;
    v_person := nullif(v_item->>'person_id', '')::uuid;
    if v_person is null then continue; end if;
    v_release := nullif(v_item->>'release_id', '')::uuid;
    v_key := nullif(left(btrim(coalesce(v_item->>'source_key', '')), 120), '');
    v_due := nullif(v_item->>'due_date', '')::date;
    v_quad := lower(coalesce(v_item->>'quadrant', ''));
    if v_quad in ('do', 'schedule', 'delegate', 'backlog') then
      v_urgent := v_quad in ('do', 'delegate');
      v_important := v_quad in ('do', 'schedule');
    else
      v_urgent := coalesce((v_item->>'urgent')::boolean, false);
      v_important := coalesce((v_item->>'important')::boolean, false);
    end if;

    v_task := null;
    v_created := false;

    -- Same notes key on the same person is the same task, even if the title changed.
    if v_key is not null then
      select id into v_task
      from public.tasks
      where owner_id = v_person and source_key = v_key
      limit 1;
    end if;

    -- Fall back to an unfinished card with the same title so a re-run does not clone it.
    if v_task is null then
      select t.id into v_task
      from public.tasks t
      where t.owner_id = v_person
        and t.done = false
        and t.scope = 'personal'
        and lower(btrim(t.title)) = lower(v_title)
      order by t.created_at
      limit 1;
    end if;

    if v_task is null then
      insert into public.tasks (
        owner_id, title, urgent, important, due_date, assigned_to, assigned_by,
        scope, release_id, huddle_id, huddle_origin, source_key
      ) values (
        v_person, v_title, v_urgent, v_important, v_due, v_person, p_actor,
        'personal', v_release, v_huddle, 'new', v_key
      ) returning id into v_task;
      v_created := true;
    else
      update public.tasks
      set title = v_title,
          urgent = v_urgent,
          important = v_important,
          due_date = coalesce(v_due, due_date),
          release_id = coalesce(v_release, release_id),
          assigned_to = coalesce(assigned_to, v_person),
          huddle_id = v_huddle,
          huddle_origin = case when v_existing and huddle_id = v_huddle and huddle_origin = 'new' then 'new' else 'carried' end,
          source_key = coalesce(v_key, source_key)
      where id = v_task;
    end if;

    insert into public.huddle_items (huddle_id, task_id, source_key)
    values (v_huddle, v_task, v_key)
    on conflict (huddle_id, task_id) do update
      set source_key = coalesce(excluded.source_key, public.huddle_items.source_key);

    if v_created and not v_existing then
      perform public.rz_notify(
        v_person, v_release,
        'Huddle action: ' || v_title,
        'huddle',
        '#/?person=' || v_person::text,
        'team'
      );
    end if;
  end loop;

  -- Unfinished work that was not named in this huddle stays on the board as carried over.
  update public.tasks t
  set huddle_id = v_huddle,
      huddle_origin = 'carried'
  where t.done = false
    and t.scope = 'personal'
    and coalesce(t.assigned_to, t.owner_id) in (
      select r.user_id from public.huddle_roster r where r.active
    )
    and not exists (
      select 1 from public.huddle_items i
      where i.huddle_id = v_huddle and i.task_id = t.id
    );

  return v_huddle;
end $$;

revoke all on function public.rz_write_huddle(text, text, timestamptz, text, text, text, jsonb, uuid) from public, anon, authenticated;

-- Portal save. Admins write the huddle. This never emails anyone.
create or replace function public.rz_save_huddle(p_title text, p_notes text, p_items jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.has_role((select auth.uid()), 'admin') then
    raise exception 'admin only';
  end if;
  return public.rz_write_huddle(
    'portal:' || gen_random_uuid()::text,
    p_title,
    now(),
    p_notes,
    p_notes,
    null,
    p_items,
    (select auth.uid())
  );
end $$;

revoke all on function public.rz_save_huddle(text, text, jsonb) from public;
grant execute on function public.rz_save_huddle(text, text, jsonb) to authenticated;

-- Richer portal save so the dashboard can store decisions and a notes link.
create or replace function public.rz_save_huddle_portal(
  p_title text,
  p_decisions text,
  p_notes_url text,
  p_items jsonb
) returns uuid
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.has_role((select auth.uid()), 'admin') then
    raise exception 'admin only';
  end if;
  return public.rz_write_huddle(
    'portal:' || gen_random_uuid()::text,
    p_title,
    now(),
    p_decisions,
    p_decisions,
    p_notes_url,
    p_items,
    (select auth.uid())
  );
end $$;

revoke all on function public.rz_save_huddle_portal(text, text, text, jsonb) from public;
grant execute on function public.rz_save_huddle_portal(text, text, text, jsonb) to authenticated;

-- Automation save, keyed on the source notes document. Service role only. Never emails.
create or replace function public.rz_save_huddle_from_notes(
  p_source_doc_id text,
  p_title text,
  p_held_at timestamptz,
  p_decisions text,
  p_notes_url text,
  p_items jsonb
) returns uuid
language plpgsql
security definer
set search_path = public
as $$
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'service role only';
  end if;
  if length(btrim(coalesce(p_source_doc_id, ''))) = 0 then
    raise exception 'source_doc_id required';
  end if;
  return public.rz_write_huddle(
    btrim(p_source_doc_id),
    p_title,
    p_held_at,
    p_decisions,
    p_decisions,
    p_notes_url,
    p_items,
    null
  );
end $$;

revoke all on function public.rz_save_huddle_from_notes(text, text, timestamptz, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.rz_save_huddle_from_notes(text, text, timestamptz, text, text, jsonb) to service_role;

-- Record one recap send. The edge function calls this after a successful enqueue.
create or replace function public.rz_mark_huddle_recap_send(
  p_huddle uuid,
  p_email text,
  p_kind text,
  p_person uuid,
  p_status text,
  p_error text
) returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'service role only';
  end if;
  insert into public.huddle_recap_sends (huddle_id, recipient_email, recipient_kind, person_id, status, error, sent_at)
  values (
    p_huddle,
    lower(btrim(p_email)),
    case when p_kind = 'team' then 'team' else 'person' end,
    p_person,
    case when p_status in ('sent', 'failed', 'skipped') then p_status else 'failed' end,
    nullif(left(coalesce(p_error, ''), 400), ''),
    now()
  )
  on conflict (huddle_id, recipient_email) do update
    set status = excluded.status,
        error = excluded.error,
        sent_at = now(),
        person_id = coalesce(excluded.person_id, public.huddle_recap_sends.person_id),
        recipient_kind = excluded.recipient_kind;

  if not exists (
    select 1 from public.huddle_recap_sends
    where huddle_id = p_huddle and status <> 'sent'
  ) and exists (
    select 1 from public.huddle_recap_sends
    where huddle_id = p_huddle and recipient_kind = 'team' and status = 'sent'
  ) then
    update public.huddles set recap_sent_at = coalesce(recap_sent_at, now()) where id = p_huddle;
  end if;
end $$;

revoke all on function public.rz_mark_huddle_recap_send(uuid, text, text, uuid, text, text) from public, anon, authenticated;
grant execute on function public.rz_mark_huddle_recap_send(uuid, text, text, uuid, text, text) to service_role;

-- Separate recap step for automation. Saving a huddle never calls this.
-- Uses the vault service role already stored for the email queue. No secret lives in this file.
create or replace function public.rz_send_huddle_recap(p_huddle uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_key text;
  v_url text := 'https://hdlpvcsxyxirywjkhsui.supabase.co/functions/v1/send-huddle-recap';
  v_request bigint;
  v_pending int;
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'service role only';
  end if;
  if p_huddle is null then
    raise exception 'huddle id required';
  end if;
  if not exists (select 1 from public.huddles where id = p_huddle) then
    raise exception 'huddle not found';
  end if;

  -- Already delivered to the team inbox and every recorded recipient. A retry is a no-op.
  if exists (
    select 1 from public.huddles h
    where h.id = p_huddle and h.recap_sent_at is not null
  ) then
    return jsonb_build_object('huddle_id', p_huddle, 'already_sent', true, 'queued', false);
  end if;

  select count(*) into v_pending
  from public.huddle_recap_sends
  where huddle_id = p_huddle and status = 'sent';

  begin
    select decrypted_secret into v_key
    from vault.decrypted_secrets
    where name = 'email_queue_service_role_key'
    limit 1;
  exception when others then
    v_key := null;
  end;

  if v_key is null or length(v_key) = 0 then
    raise exception 'email_queue_service_role_key is not in vault';
  end if;

  update public.huddles set recap_requested_at = now() where id = p_huddle;

  select net.http_post(
    url := v_url,
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || v_key
    ),
    body := jsonb_build_object('huddleId', p_huddle)
  ) into v_request;

  return jsonb_build_object(
    'huddle_id', p_huddle,
    'already_sent', false,
    'queued', true,
    'request_id', v_request,
    'prior_sends', v_pending
  );
end $$;

revoke all on function public.rz_send_huddle_recap(uuid) from public, anon, authenticated;
grant execute on function public.rz_send_huddle_recap(uuid) to service_role;
