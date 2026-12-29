-- Huddle cards can carry a short detail line and a carried-from label.
-- Decisions are stored as a list. Additive and safe to re-run. Does not send email.

alter table public.tasks add column if not exists detail text;
alter table public.tasks add column if not exists carried_from text;
alter table public.huddles add column if not exists decision_items jsonb not null default '[]'::jsonb;

grant select (detail, carried_from) on public.tasks to authenticated;
grant select (decision_items) on public.huddles to authenticated;

-- Turn a decisions payload into a clean list. Accepts a JSON array or plain lines.
create or replace function public.rz_decision_items(p_decisions text)
returns jsonb
language plpgsql
immutable
as $$
declare
  v_json jsonb;
  v_item text;
  v_out jsonb := '[]'::jsonb;
begin
  if length(btrim(coalesce(p_decisions, ''))) = 0 then
    return '[]'::jsonb;
  end if;
  begin
    v_json := p_decisions::jsonb;
  exception when others then
    v_json := null;
  end;
  if v_json is not null and jsonb_typeof(v_json) = 'array' then
    for v_item in select jsonb_array_elements_text(v_json) loop
      if length(btrim(v_item)) > 0 then
        v_out := v_out || jsonb_build_array(left(btrim(v_item), 400));
      end if;
    end loop;
    return v_out;
  end if;
  for v_item in select btrim(value) from regexp_split_to_table(p_decisions, E'\\n+') as value loop
    if length(v_item) > 0 then
      v_out := v_out || jsonb_build_array(left(v_item, 400));
    end if;
  end loop;
  return v_out;
end $$;

revoke all on function public.rz_decision_items(text) from public, anon, authenticated;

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
begin
  if jsonb_typeof(coalesce(p_items, '[]'::jsonb)) <> 'array' then
    raise exception 'items must be a list';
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
          notes_url = nullif(left(coalesce(p_notes_url, notes_url, ''), 500), '')
      where id = v_huddle;
    end if;
  end if;

  if v_huddle is null then
    insert into public.huddles (title, notes, decisions, decision_items, notes_url, source_doc_id, held_at, created_by)
    values (
      left(coalesce(nullif(btrim(p_title), ''), 'Huddle recap'), 140),
      left(coalesce(p_notes, ''), 8000),
      left(coalesce(p_decisions, p_notes, ''), 8000),
      v_decisions,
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
        and lower(btrim(t.title)) = lower(v_title)
      order by t.created_at
      limit 1;
    end if;

    -- A carried_from label means this card was already open before this huddle.
    v_origin := case when v_carried is not null then 'carried' else 'new' end;

    if v_task is null then
      insert into public.tasks (
        owner_id, title, detail, urgent, important, due_date, assigned_to, assigned_by,
        scope, release_id, huddle_id, huddle_origin, source_key, carried_from
      ) values (
        v_person, v_title, v_detail, v_urgent, v_important, v_due, v_person, p_actor,
        'personal', v_release, v_huddle, v_origin, v_key, v_carried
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
          carried_from = coalesce(v_carried, carried_from)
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
