-- Team objectives, task links, and meeting updates that do not undo a manual quadrant move.
-- Additive and safe to re-run. Does not send email. Objectives are data, not hardcoded rows.

create table if not exists public.huddle_objectives (
  id uuid primary key default gen_random_uuid(),
  key text not null,
  title text not null,
  detail text,
  owner_id uuid,
  sort_order integer not null default 100,
  is_leading boolean not null default false,
  active boolean not null default true,
  group_key text not null default 'team',
  updated_at timestamptz not null default now(),
  unique (group_key, key)
);

alter table public.huddle_objectives enable row level security;
drop policy if exists huddle_objectives_team_read on public.huddle_objectives;
create policy huddle_objectives_team_read on public.huddle_objectives
  for select to authenticated
  using (public.is_team_member((select auth.uid())));
drop policy if exists huddle_objectives_admin_write on public.huddle_objectives;
create policy huddle_objectives_admin_write on public.huddle_objectives
  for all to authenticated
  using (public.has_role((select auth.uid()), 'admin'))
  with check (public.has_role((select auth.uid()), 'admin'));
grant select, insert, update, delete on public.huddle_objectives to authenticated;
grant all on public.huddle_objectives to service_role;

alter table public.tasks add column if not exists objective_id uuid references public.huddle_objectives(id) on delete set null;
alter table public.tasks add column if not exists quadrant_manual boolean not null default false;
create index if not exists tasks_objective_id_idx on public.tasks (objective_id) where objective_id is not null;
grant select (objective_id, quadrant_manual) on public.tasks to authenticated;

-- Automation creates or updates objectives by stable key.
create or replace function public.rz_save_objectives(p_objectives jsonb, p_group_key text default 'team')
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_item jsonb;
  v_count integer := 0;
  v_group text := coalesce(nullif(btrim(p_group_key), ''), 'team');
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'service role only';
  end if;
  if jsonb_typeof(coalesce(p_objectives, '[]'::jsonb)) <> 'array' then
    raise exception 'objectives must be a list';
  end if;
  for v_item in select value from jsonb_array_elements(p_objectives) loop
    if length(btrim(coalesce(v_item->>'key', ''))) = 0 or length(btrim(coalesce(v_item->>'title', ''))) = 0 then
      continue;
    end if;
    insert into public.huddle_objectives (key, title, detail, owner_id, sort_order, is_leading, active, group_key, updated_at)
    values (
      left(btrim(v_item->>'key'), 80),
      left(btrim(v_item->>'title'), 180),
      nullif(left(btrim(coalesce(v_item->>'detail', '')), 400), ''),
      nullif(v_item->>'owner_id', '')::uuid,
      coalesce((v_item->>'sort_order')::integer, 100),
      -- Payload field is is_leading. leading is accepted only as a fallback name.
      coalesce((v_item->>'is_leading')::boolean, (v_item->>'leading')::boolean, false),
      coalesce((v_item->>'active')::boolean, true),
      v_group,
      now()
    )
    on conflict (group_key, key) do update
      set title = excluded.title,
          detail = coalesce(excluded.detail, public.huddle_objectives.detail),
          owner_id = coalesce(excluded.owner_id, public.huddle_objectives.owner_id),
          sort_order = excluded.sort_order,
          is_leading = excluded.is_leading,
          active = excluded.active,
          updated_at = now();
    v_count := v_count + 1;
  end loop;
  return v_count;
end $$;

revoke all on function public.rz_save_objectives(jsonb, text) from public, anon, authenticated;
grant execute on function public.rz_save_objectives(jsonb, text) to service_role;

create or replace function public.rz_objective_id(p_key text, p_group text)
returns uuid
language sql
stable
as $$
  select id from public.huddle_objectives
  where group_key = coalesce(nullif(p_group, ''), 'team')
    and key = nullif(btrim(coalesce(p_key, '')), '')
  limit 1
$$;

-- Shared card writer. Existing cards keep a manual quadrant. Source keys stay idempotent.
create or replace function public.rz_apply_meeting_item(
  p_item jsonb,
  p_actor uuid,
  p_group text,
  p_huddle uuid,
  p_existing_huddle boolean
) returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_title text;
  v_person uuid;
  v_release uuid;
  v_key text;
  v_detail text;
  v_carried text;
  v_due date;
  v_quad text;
  v_urgent boolean;
  v_important boolean;
  v_task uuid;
  v_objective uuid;
  v_manual boolean := false;
begin
  v_title := left(btrim(coalesce(p_item->>'title', '')), 200);
  v_person := nullif(p_item->>'person_id', '')::uuid;
  if length(v_title) = 0 or v_person is null then
    return null;
  end if;
  v_release := nullif(p_item->>'release_id', '')::uuid;
  v_key := nullif(left(btrim(coalesce(p_item->>'source_key', '')), 120), '');
  v_detail := nullif(left(btrim(coalesce(p_item->>'detail', '')), 280), '');
  v_carried := nullif(left(btrim(coalesce(p_item->>'carried_from', '')), 80), '');
  v_due := nullif(p_item->>'due_date', '')::date;
  v_quad := lower(coalesce(p_item->>'quadrant', ''));
  if v_quad in ('do', 'schedule', 'delegate', 'backlog') then
    v_urgent := v_quad in ('do', 'delegate');
    v_important := v_quad in ('do', 'schedule');
  else
    v_urgent := coalesce((p_item->>'urgent')::boolean, false);
    v_important := coalesce((p_item->>'important')::boolean, false);
  end if;
  v_objective := public.rz_objective_id(p_item->>'objective_key', p_group);

  if v_key is not null then
    select id, quadrant_manual into v_task, v_manual
    from public.tasks
    where owner_id = v_person and source_key = v_key
    limit 1;
  end if;
  if v_task is null then
    select t.id, t.quadrant_manual into v_task, v_manual
    from public.tasks t
    where t.owner_id = v_person
      and t.done = false
      and t.scope = 'personal'
      and coalesce(t.huddle_group, 'team') = p_group
      and lower(btrim(t.title)) = lower(v_title)
    order by t.created_at
    limit 1;
  end if;

  if v_task is null then
    insert into public.tasks (
      owner_id, title, detail, urgent, important, due_date, assigned_to, assigned_by,
      scope, release_id, huddle_id, huddle_origin, source_key, carried_from, huddle_group, objective_id
    ) values (
      v_person, v_title, v_detail, v_urgent, v_important, v_due, v_person, p_actor,
      'personal', v_release, p_huddle,
      case when v_carried is not null then 'carried' else 'new' end,
      v_key, v_carried, p_group, v_objective
    ) returning id into v_task;
  else
    update public.tasks
    set title = v_title,
        detail = coalesce(v_detail, detail),
        urgent = case when coalesce(v_manual, false) then urgent else v_urgent end,
        important = case when coalesce(v_manual, false) then important else v_important end,
        due_date = coalesce(v_due, due_date),
        release_id = coalesce(v_release, release_id),
        assigned_to = coalesce(assigned_to, v_person),
        huddle_id = coalesce(p_huddle, huddle_id),
        huddle_origin = case
          when v_carried is not null then 'carried'
          when p_existing_huddle and huddle_id = p_huddle and huddle_origin = 'new' then 'new'
          when p_huddle is null then huddle_origin
          else 'carried'
        end,
        source_key = coalesce(v_key, source_key),
        carried_from = coalesce(v_carried, carried_from),
        huddle_group = p_group,
        objective_id = coalesce(v_objective, objective_id)
    where id = v_task;
  end if;
  return v_task;
end $$;

revoke all on function public.rz_apply_meeting_item(jsonb, uuid, text, uuid, boolean) from public, anon, authenticated;
revoke all on function public.rz_objective_id(text, text) from public, anon, authenticated;

-- A 1:1 or other meeting can update cards without opening a weekly huddle or moving quadrants by force.
create or replace function public.rz_save_meeting_tasks(
  p_source_doc_id text,
  p_kind text,
  p_items jsonb,
  p_group_key text default 'team'
) returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_item jsonb;
  v_count integer := 0;
  v_group text := coalesce(nullif(btrim(p_group_key), ''), 'team');
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'service role only';
  end if;
  if length(btrim(coalesce(p_source_doc_id, ''))) = 0 then
    raise exception 'source_doc_id required';
  end if;
  if jsonb_typeof(coalesce(p_items, '[]'::jsonb)) <> 'array' then
    raise exception 'items must be a list';
  end if;
  for v_item in select value from jsonb_array_elements(p_items) loop
    -- Same source_key updates the existing card. A 1:1 does not create a second copy.
    if public.rz_apply_meeting_item(v_item, null, v_group, null, true) is not null then
      v_count := v_count + 1;
    end if;
  end loop;
  return v_count;
end $$;

revoke all on function public.rz_save_meeting_tasks(text, text, jsonb, text) from public, anon, authenticated;
grant execute on function public.rz_save_meeting_tasks(text, text, jsonb, text) to service_role;

-- Weekly huddle saves now link objectives and leave a manual quadrant alone.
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
  v_key text;
  v_created boolean;
  v_decisions jsonb;
  v_group text;
  v_before uuid;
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
    select id into v_huddle from public.huddles where source_doc_id = btrim(p_source_doc_id);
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
    ) returning id into v_huddle;
  end if;

  for v_item in select value from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) loop
    v_person := nullif(v_item->>'person_id', '')::uuid;
    v_key := nullif(left(btrim(coalesce(v_item->>'source_key', '')), 120), '');
    v_before := null;
    if v_person is not null and v_key is not null then
      select id into v_before from public.tasks where owner_id = v_person and source_key = v_key limit 1;
    end if;
    v_task := public.rz_apply_meeting_item(v_item, p_actor, v_group, v_huddle, v_existing);
    if v_task is null then continue; end if;
    v_created := v_before is null and not exists (
      select 1 from public.huddle_items where huddle_id = v_huddle and task_id = v_task
    );

    insert into public.huddle_items (huddle_id, task_id, source_key)
    values (v_huddle, v_task, v_key)
    on conflict (huddle_id, task_id) do update
      set source_key = coalesce(excluded.source_key, public.huddle_items.source_key);

    if v_created and not v_existing and v_person is not null then
      perform public.rz_notify(
        v_person, nullif(v_item->>'release_id', '')::uuid,
        'Huddle action: ' || left(btrim(coalesce(v_item->>'title', '')), 200),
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
