-- Huddle summary, analysis, and separate briefing groups.
-- Existing save calls keep working. Additive and safe to re-run. Does not send email.

create table if not exists public.huddle_groups (
  key text primary key,
  label text not null,
  created_at timestamptz not null default now()
);

insert into public.huddle_groups (key, label)
values ('team', 'Core team'), ('developers', 'Developers')
on conflict (key) do nothing;

alter table public.huddle_groups enable row level security;
drop policy if exists huddle_groups_team_read on public.huddle_groups;
create policy huddle_groups_team_read on public.huddle_groups
  for select to authenticated
  using (public.is_team_member((select auth.uid())));
grant select on public.huddle_groups to authenticated;
grant all on public.huddle_groups to service_role;

alter table public.huddle_roster add column if not exists group_key text not null default 'team';
alter table public.huddles add column if not exists group_key text not null default 'team';
alter table public.huddles add column if not exists summary text;
alter table public.huddles add column if not exists analysis jsonb not null default '{}'::jsonb;
alter table public.tasks add column if not exists huddle_group text not null default 'team';

-- A person can sit on more than one briefing roster later. Core team stays the default.
alter table public.huddle_roster drop constraint if exists huddle_roster_pkey;
alter table public.huddle_roster add constraint huddle_roster_pkey primary key (group_key, user_id);

create index if not exists huddles_group_held_idx on public.huddles (group_key, held_at desc);
create index if not exists tasks_huddle_group_idx on public.tasks (huddle_group);

grant select (group_key) on public.huddle_roster to authenticated;
grant select (group_key, summary, analysis) on public.huddles to authenticated;
grant select (huddle_group) on public.tasks to authenticated;

create or replace function public.rz_analysis_object(p_analysis jsonb)
returns jsonb
language plpgsql
immutable
as $$
begin
  if p_analysis is null or jsonb_typeof(p_analysis) <> 'object' then
    return '{}'::jsonb;
  end if;
  return jsonb_build_object(
    'themes', coalesce(p_analysis->'themes', '[]'::jsonb),
    'risks', coalesce(p_analysis->'risks', '[]'::jsonb),
    'next', coalesce(p_analysis->'next', '[]'::jsonb)
  );
end $$;

revoke all on function public.rz_analysis_object(jsonb) from public, anon, authenticated;

-- Drop the old writer so every save uses the version with optional summary fields.
drop function if exists public.rz_write_huddle(text, text, timestamptz, text, text, text, jsonb, uuid);

create or replace function public.rz_write_huddle(
  p_source_doc_id text,
  p_title text,
  p_held_at timestamptz,
  p_decisions text,
  p_notes text,
  p_notes_url text,
  p_items jsonb,
  p_actor uuid,
  p_summary text default null,
  p_analysis jsonb default null,
  p_group_key text default 'team'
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
  v_detail text;
  v_carried text;
  v_key text;
  v_urgent boolean;
  v_important boolean;
  v_due date;
  v_quad text;
  v_created boolean;
  v_origin text;
  v_decisions jsonb;
  v_group text;
begin
  if jsonb_typeof(coalesce(p_items, '[]'::jsonb)) <> 'array' then
    raise exception 'items must be a list';
  end if;

  v_group := coalesce(nullif(btrim(p_group_key), ''), 'team');
  if not exists (select 1 from public.huddle_groups where key = v_group) then
    raise exception 'unknown huddle group';
  end if;

  v_decisions := public.rz_decision_items(p_decisions);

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
          decision_items = v_decisions,
          notes = left(coalesce(p_notes, notes, ''), 8000),
          notes_url = nullif(left(coalesce(p_notes_url, notes_url, ''), 500), ''),
          summary = coalesce(nullif(left(btrim(coalesce(p_summary, '')), 4000), ''), summary),
          analysis = case when p_analysis is null then analysis else public.rz_analysis_object(p_analysis) end,
          group_key = v_group
      where id = v_huddle;
    end if;
  end if;

  if v_huddle is null then
    insert into public.huddles (
      title, notes, decisions, decision_items, notes_url, source_doc_id, held_at, created_by,
      summary, analysis, group_key
    ) values (
      left(coalesce(nullif(btrim(p_title), ''), 'Huddle recap'), 140),
      left(coalesce(p_notes, ''), 8000),
      left(coalesce(p_decisions, p_notes, ''), 8000),
      v_decisions,
      nullif(left(coalesce(p_notes_url, ''), 500), ''),
      nullif(btrim(coalesce(p_source_doc_id, '')), ''),
      coalesce(p_held_at, now()),
      p_actor,
      nullif(left(btrim(coalesce(p_summary, '')), 4000), ''),
      public.rz_analysis_object(p_analysis),
      v_group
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
    v_detail := nullif(left(btrim(coalesce(v_item->>'detail', '')), 280), '');
    v_carried := nullif(left(btrim(coalesce(v_item->>'carried_from', '')), 80), '');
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

    if v_key is not null then
      select id into v_task
      from public.tasks
      where owner_id = v_person and source_key = v_key
      limit 1;
    end if;

    if v_task is null then
      select t.id into v_task
      from public.tasks t
      where t.owner_id = v_person
        and t.done = false
        and t.scope = 'personal'
        and coalesce(t.huddle_group, 'team') = v_group
        and lower(btrim(t.title)) = lower(v_title)
      order by t.created_at
      limit 1;
    end if;

    v_origin := case when v_carried is not null then 'carried' else 'new' end;

    if v_task is null then
      insert into public.tasks (
        owner_id, title, detail, urgent, important, due_date, assigned_to, assigned_by,
        scope, release_id, huddle_id, huddle_origin, source_key, carried_from, huddle_group
      ) values (
        v_person, v_title, v_detail, v_urgent, v_important, v_due, v_person, p_actor,
        'personal', v_release, v_huddle, v_origin, v_key, v_carried, v_group
      ) returning id into v_task;
      v_created := true;
    else
      update public.tasks
      set title = v_title,
          detail = coalesce(v_detail, detail),
          urgent = v_urgent,
          important = v_important,
          due_date = coalesce(v_due, due_date),
          release_id = coalesce(v_release, release_id),
          assigned_to = coalesce(assigned_to, v_person),
          huddle_id = v_huddle,
          huddle_origin = case
            when v_carried is not null then 'carried'
            when v_existing and huddle_id = v_huddle and huddle_origin = 'new' then 'new'
            else 'carried'
          end,
          source_key = coalesce(v_key, source_key),
          carried_from = coalesce(v_carried, carried_from),
          huddle_group = v_group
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

  update public.tasks t
  set huddle_id = v_huddle,
      huddle_origin = 'carried'
  where t.done = false
    and t.scope = 'personal'
    and coalesce(t.huddle_group, 'team') = v_group
    and coalesce(t.assigned_to, t.owner_id) in (
      select r.user_id from public.huddle_roster r where r.active and r.group_key = v_group
    )
    and not exists (
      select 1 from public.huddle_items i
      where i.huddle_id = v_huddle and i.task_id = t.id
    );

  return v_huddle;
end $$;

revoke all on function public.rz_write_huddle(text, text, timestamptz, text, text, text, jsonb, uuid, text, jsonb, text) from public, anon, authenticated;

-- Old 6-argument notes save still works. New optional fields can be filled by automation.
drop function if exists public.rz_save_huddle_from_notes(text, text, timestamptz, text, text, jsonb);
create or replace function public.rz_save_huddle_from_notes(
  p_source_doc_id text,
  p_title text,
  p_held_at timestamptz,
  p_decisions text,
  p_notes_url text,
  p_items jsonb,
  p_summary text default null,
  p_analysis jsonb default null,
  p_group_key text default 'team'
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
    null,
    p_summary,
    p_analysis,
    p_group_key
  );
end $$;

revoke all on function public.rz_save_huddle_from_notes(text, text, timestamptz, text, text, jsonb, text, jsonb, text) from public, anon, authenticated;
grant execute on function public.rz_save_huddle_from_notes(text, text, timestamptz, text, text, jsonb, text, jsonb, text) to service_role;

drop function if exists public.rz_save_huddle_portal(text, text, text, jsonb);
create or replace function public.rz_save_huddle_portal(
  p_title text,
  p_decisions text,
  p_notes_url text,
  p_items jsonb,
  p_summary text default null,
  p_analysis jsonb default null,
  p_group_key text default 'team'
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
    (select auth.uid()),
    p_summary,
    p_analysis,
    p_group_key
  );
end $$;

revoke all on function public.rz_save_huddle_portal(text, text, text, jsonb, text, jsonb, text) from public;
grant execute on function public.rz_save_huddle_portal(text, text, text, jsonb, text, jsonb, text) to authenticated;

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
