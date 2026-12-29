-- Store one RQA standard on each team huddle. The next weekly huddle gets the next number, wrapping after 12.
-- Additive and safe to re-run. Does not send email. Developer huddles stay blank.

alter table public.huddles add column if not exists rqa_standard smallint;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'huddles_rqa_standard_range'
      and conrelid = 'public.huddles'::regclass
  ) then
    alter table public.huddles
      add constraint huddles_rqa_standard_range
      check (rqa_standard is null or (rqa_standard >= 1 and rqa_standard <= 12));
  end if;
end $$;

grant select (rqa_standard) on public.huddles to authenticated;

-- Pick the next team standard from the latest earlier team huddle that already has one.
create or replace function public.rz_next_rqa_standard(p_held_at timestamptz, p_exclude uuid default null)
returns smallint
language sql
stable
set search_path = public
as $$
  select case
    when prev.rqa_standard is null then 1
    when prev.rqa_standard >= 12 then 1
    else prev.rqa_standard + 1
  end
  from (
    select h.rqa_standard
    from public.huddles h
    where h.group_key = 'team'
      and h.rqa_standard is not null
      and (p_exclude is null or h.id <> p_exclude)
      and h.held_at < coalesce(p_held_at, now())
    order by h.held_at desc
    limit 1
  ) prev
  union all
  select 1
  where not exists (
    select 1
    from public.huddles h
    where h.group_key = 'team'
      and h.rqa_standard is not null
      and (p_exclude is null or h.id <> p_exclude)
      and h.held_at < coalesce(p_held_at, now())
  )
  limit 1;
$$;

revoke all on function public.rz_next_rqa_standard(timestamptz, uuid) from public, anon, authenticated;

drop function if exists public.rz_save_huddle_from_notes(text, text, timestamptz, text, text, jsonb, text, jsonb, text);
drop function if exists public.rz_save_huddle_portal(text, text, text, jsonb, text, jsonb, text);
drop function if exists public.rz_write_huddle(text, text, timestamptz, text, text, text, jsonb, uuid, text, jsonb, text);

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
  p_group_key text default 'team',
  p_rqa_standard integer default null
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
  v_rqa smallint;
  v_kept smallint;
begin
  if jsonb_typeof(coalesce(p_items, '[]'::jsonb)) <> 'array' then
    raise exception 'items must be a list';
  end if;

  v_group := coalesce(nullif(btrim(p_group_key), ''), 'team');
  if not exists (select 1 from public.huddle_groups where key = v_group) then
    raise exception 'unknown huddle group';
  end if;
  if p_rqa_standard is not null and (p_rqa_standard < 1 or p_rqa_standard > 12) then
    raise exception 'rqa standard must be 1 to 12';
  end if;

  v_decisions := public.rz_decision_items(p_decisions);

  if nullif(btrim(coalesce(p_source_doc_id, '')), '') is not null then
    select id, rqa_standard into v_huddle, v_kept from public.huddles where source_doc_id = btrim(p_source_doc_id);
    if v_huddle is not null then
      v_existing := true;
      -- Keep the standard already stored on this huddle, unless notes pass an override.
      if v_group = 'team' then
        v_rqa := coalesce(p_rqa_standard::smallint, v_kept, public.rz_next_rqa_standard(coalesce(p_held_at, now()), v_huddle));
      end if;
      update public.huddles
      set title = left(coalesce(nullif(btrim(p_title), ''), title), 140),
          held_at = coalesce(p_held_at, held_at),
          decisions = left(coalesce(p_decisions, decisions, ''), 8000),
          decision_items = v_decisions,
          notes = left(coalesce(p_notes, notes, ''), 8000),
          notes_url = nullif(left(coalesce(p_notes_url, notes_url, ''), 500), ''),
          summary = coalesce(nullif(left(btrim(coalesce(p_summary, '')), 4000), ''), summary),
          analysis = case when p_analysis is null then analysis else public.rz_analysis_object(p_analysis) end,
          group_key = v_group,
          rqa_standard = case when v_group = 'team' then v_rqa else null end
      where id = v_huddle;
    end if;
  end if;

  if v_huddle is null then
    if v_group = 'team' then
      v_rqa := coalesce(p_rqa_standard::smallint, public.rz_next_rqa_standard(coalesce(p_held_at, now()), null));
    end if;
    insert into public.huddles (
      title, notes, decisions, decision_items, notes_url, source_doc_id, held_at, created_by,
      summary, analysis, group_key, rqa_standard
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
      v_group,
      v_rqa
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

revoke all on function public.rz_write_huddle(text, text, timestamptz, text, text, text, jsonb, uuid, text, jsonb, text, integer) from public, anon, authenticated;

create or replace function public.rz_save_huddle_from_notes(
  p_source_doc_id text,
  p_title text,
  p_held_at timestamptz,
  p_decisions text,
  p_notes_url text,
  p_items jsonb,
  p_summary text default null,
  p_analysis jsonb default null,
  p_group_key text default 'team',
  p_rqa_standard integer default null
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
    p_group_key,
    p_rqa_standard
  );
end $$;

revoke all on function public.rz_save_huddle_from_notes(text, text, timestamptz, text, text, jsonb, text, jsonb, text, integer) from public, anon, authenticated;
grant execute on function public.rz_save_huddle_from_notes(text, text, timestamptz, text, text, jsonb, text, jsonb, text, integer) to service_role;

create or replace function public.rz_save_huddle_portal(
  p_title text,
  p_decisions text,
  p_notes_url text,
  p_items jsonb,
  p_summary text default null,
  p_analysis jsonb default null,
  p_group_key text default 'team',
  p_rqa_standard integer default null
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
    p_group_key,
    p_rqa_standard
  );
end $$;

revoke all on function public.rz_save_huddle_portal(text, text, text, jsonb, text, jsonb, text, integer) from public, anon, authenticated;
grant execute on function public.rz_save_huddle_portal(text, text, text, jsonb, text, jsonb, text, integer) to authenticated;

-- The Dec 28 team huddle starts the rotation at 01. Later huddles keep whatever they were given.
update public.huddles
set rqa_standard = 1
where id = '2b081afa-26ab-4039-9871-d08510fc7e41'
  and group_key = 'team';
