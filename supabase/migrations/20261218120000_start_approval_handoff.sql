-- Start briefs wait for an admin. Approval unlocks the same workspace for the client and the team.
-- Distribute can then carry the account, profile, and points balance to rhozeland.app.
-- Additive and safe to re-run.

alter table public.releases drop constraint if exists releases_client_status_check;
alter table public.releases add constraint releases_client_status_check
  check (client_status in (
    'submitted', 'in_review', 'proposal_sent', 'accepted', 'deposit_paid',
    'in_production', 'delivered', 'complete', 'paused', 'cancelled',
    'brief', 'estimate_sent', 'deposit_pending', 'active', 'completed',
    'pending_approval'
  ));

alter table public.rhozeos_links add column if not exists status text;
update public.rhozeos_links set status = 'linked' where status is null and rhozeos_user_id is not null;
update public.rhozeos_links set status = 'sent' where status is null;
alter table public.rhozeos_links alter column status set default 'sent';
alter table public.rhozeos_links alter column status set not null;

do $$ begin
  alter table public.rhozeos_links
    add constraint rhozeos_links_status_check check (status in ('sent', 'linked'));
exception when duplicate_object then null;
end $$;

-- Owner or teammate can open one project room. The owner token never leaves the database.
create or replace function public.rz_open_workspace(p_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare v public.releases%rowtype;
begin
  if (select auth.uid()) is null then raise exception 'sign in required'; end if;
  if not public.rz_release_reader(p_id) then raise exception 'not allowed'; end if;
  select * into v from public.releases where id = p_id;
  if v.id is null then raise exception 'not found'; end if;
  return to_jsonb(v) - 'owner_token' - 'square_customer_id';
end $$;

revoke all on function public.rz_open_workspace(uuid) from public;
grant execute on function public.rz_open_workspace(uuid) to authenticated;

-- A /start submit files the inbox row and holds the project until a teammate accepts it.
create or replace function public.rz_finalize_project(p_token text, p_data jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
  v_intake uuid;
  v_intent text;
  v_role jsonb;
  v_person text;
  v_i int := 0;
begin
  if (select auth.uid()) is null then raise exception 'sign in required'; end if;
  v_intent := case when p_data->>'intent' = 'hire' then 'hire' else 'create' end;
  v_id := public.release_save(p_token, null, jsonb_build_object(
    'title', left(coalesce(p_data->>'title', ''), 120),
    'creator_name', left(coalesce(p_data->>'creator_name', ''), 100),
    'creator_email', left(coalesce(p_data->>'creator_email', ''), 200),
    'answers', coalesce(p_data->'answers', '{}'::jsonb),
    'budget_cents', greatest(0, least(coalesce((p_data->>'budget_cents')::bigint, 0), 100000000000)),
    'milestones', coalesce(p_data->'milestones', '[]'::jsonb),
    'current_step', 1
  ));
  -- Stay a private client project. Publishing is a later owner action, after approval.
  update public.releases set
    kind = 'client',
    client_status = 'pending_approval',
    status = 'draft',
    user_id = coalesce(user_id, (select auth.uid()))
  where id = v_id;

  update public.intake_requests set
    contact_name = left(coalesce(nullif(p_data->>'creator_name', ''), 'Rhozeland client'), 200),
    contact_email = left(coalesce(p_data->>'creator_email', ''), 320),
    cart = jsonb_build_object('flow', 'designlab', 'intent', v_intent, 'call_slot', p_data->>'call_slot', 'help', p_data->'help', 'reference_link', p_data->>'reference_link', 'roles', p_data->'roles'),
    message = left(coalesce(p_data->>'message', ''), 10000),
    status = 'pending'
  where release_id = v_id and status in ('pending', 'new', 'concierge')
  returning id into v_intake;

  if v_intake is null then
    insert into public.intake_requests (contact_name, contact_email, cart, message, status, release_id)
    values (
      left(coalesce(nullif(p_data->>'creator_name', ''), 'Rhozeland client'), 200),
      left(coalesce(p_data->>'creator_email', ''), 320),
      jsonb_build_object('flow', 'designlab', 'intent', v_intent, 'call_slot', p_data->>'call_slot', 'help', p_data->'help', 'reference_link', p_data->>'reference_link', 'roles', p_data->'roles'),
      left(coalesce(p_data->>'message', ''), 10000),
      'pending',
      v_id
    ) returning id into v_intake;
  end if;

  if coalesce(p_data->>'reference_link', '') ~* '^https?://' then
    insert into public.rz_files (release_id, kind, storage_path, name, audience, uploaded_by)
    select v_id, 'reference', 'external', left(p_data->>'reference_link', 500), 'team_and_client', (select auth.uid())
    where not exists (
      select 1 from public.rz_files f
      where f.release_id = v_id and f.kind = 'reference' and f.name = left(p_data->>'reference_link', 500)
    );
  end if;

  if not exists (select 1 from public.rz_open_roles where release_id = v_id) then
    for v_role in select * from jsonb_array_elements(coalesce(p_data->'roles', '[]'::jsonb)) loop
      v_i := v_i + 1;
      insert into public.rz_open_roles (release_id, position, title, headcount, timing, amount_cents, currency, rate_unit, discuss, location, responsibilities, skills)
      values (
        v_id, v_i, left(coalesce(v_role->>'title', 'Role'), 80), greatest(1, coalesce((v_role->>'count')::int, 1)),
        left(coalesce(v_role->>'timing', ''), 200),
        case when coalesce((v_role->>'discuss')::boolean, false) then null else greatest(0, coalesce((v_role->>'amount')::numeric, 0) * 100)::bigint end,
        coalesce(v_role->>'currency', 'CAD'), coalesce(v_role->>'rateUnit', 'per day'),
        coalesce((v_role->>'discuss')::boolean, false), left(coalesce(v_role->>'location', ''), 200),
        left(coalesce(v_role->>'responsibilities', ''), 2000), left(coalesce(v_role->>'skills', ''), 2000)
      );
    end loop;
  end if;

  if not exists (select 1 from public.release_team_members where release_id = v_id) then
    for v_person in select jsonb_array_elements_text(coalesce(p_data->'people', '[]'::jsonb)) loop
      insert into public.release_team_members (release_id, display_name, email)
      values (v_id, left(split_part(v_person, '@', 1), 80), case when v_person like '%@%' then left(v_person, 200) else null end);
    end loop;
  end if;

  if jsonb_array_length(coalesce(p_data->'milestones', '[]'::jsonb)) > 0
     and not exists (select 1 from public.rz_phases where release_id = v_id) then
    insert into public.rz_phases (release_id, position, title, status)
    values (v_id, 1, left(p_data->'milestones'->0->>'title', 120), 'upcoming');
    insert into public.rz_milestones (release_id, phase_id, position, title, deliverable, status)
    select v_id, p.id, 1, p.title, '', 'planned' from public.rz_phases p where p.release_id = v_id order by p.position limit 1;
  end if;

  insert into public.rz_boards (id, release_id) values (v_id, v_id) on conflict (id) do nothing;

  return jsonb_build_object('release_id', v_id, 'intake_id', v_intake, 'client_status', 'pending_approval');
end $$;

revoke all on function public.rz_finalize_project(text, jsonb) from public;
grant execute on function public.rz_finalize_project(text, jsonb) to authenticated;

-- Accept unlocks the existing project. The client's user_id stays theirs.
create or replace function public.rz_accept_intake(p_intake uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v public.intake_requests%rowtype;
  v_id uuid;
  v_owner uuid;
  v_title text;
  v_prev text;
begin
  if not public.is_team_member((select auth.uid())) then raise exception 'team only'; end if;
  select * into v from public.intake_requests where id = p_intake;
  if v.id is null then raise exception 'request not found'; end if;
  v_id := v.release_id;
  if v_id is null then
    select id into v_owner from public.profiles
    where email is not null and lower(email) = lower(nullif(btrim(v.contact_email), ''))
    limit 1;
    insert into public.releases (
      owner_token, user_id, title, creator_name, creator_email, kind, client_status, status, answers, assigned_to, priority
    ) values (
      replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''),
      coalesce(v_owner, (select auth.uid())),
      left(coalesce(nullif(btrim(v.contact_name), ''), 'Client project'), 120),
      left(coalesce(v.contact_name, ''), 100),
      left(nullif(btrim(v.contact_email), ''), 200),
      'client',
      'active',
      'draft',
      jsonb_build_object('source', 'intake', 'intake_id', v.id, 'brief', left(coalesce(v.message, ''), 4000), 'flow', 'designlab'),
      (select auth.uid()),
      'normal'
    ) returning id, user_id, title into v_id, v_owner, v_title;
    v_prev := 'pending_approval';
  else
    select client_status, user_id, title into v_prev, v_owner, v_title
    from public.releases where id = v_id;
    if not found then raise exception 'project not found'; end if;
    update public.releases set
      kind = 'client',
      assigned_to = coalesce(assigned_to, (select auth.uid())),
      client_status = case
        when client_status in ('pending_approval', 'brief', 'submitted') then 'active'
        else client_status
      end
    where id = v_id
    returning user_id, title, client_status into v_owner, v_title, v_prev;
  end if;

  update public.intake_requests
  set release_id = v_id, status = 'converted'
  where id = p_intake;

  if v_owner is not null and v_owner is distinct from (select auth.uid()) then
    perform public.rz_notify(
      v_owner,
      v_id,
      coalesce(v_title, 'Your project') || ' is approved. Open the shared workspace.',
      'project_approved',
      '/workspace/' || v_id::text,
      'client'
    );
  end if;
  return v_id;
end $$;

revoke all on function public.rz_accept_intake(uuid) from public;
grant execute on function public.rz_accept_intake(uuid) to authenticated;

-- Status moves can also unlock a pending brief, and they tell the client where to go.
create or replace function public.rz_set_client_status(p_release uuid, p_status text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare v_owner uuid; v_title text; v_assignee uuid; v_prev text;
begin
  if not public.is_team_member((select auth.uid())) then raise exception 'team only'; end if;
  if p_status not in (
    'submitted','in_review','proposal_sent','accepted','deposit_paid','in_production','delivered','complete','paused','cancelled',
    'brief','estimate_sent','deposit_pending','active','completed','pending_approval'
  ) then
    raise exception 'bad status';
  end if;
  select client_status into v_prev from public.releases where id = p_release and kind = 'client';
  update public.releases
  set client_status = p_status
  where id = p_release and kind = 'client'
  returning user_id, title, assigned_to into v_owner, v_title, v_assignee;
  if v_prev = 'pending_approval' and p_status not in ('pending_approval', 'cancelled') then
    update public.intake_requests
    set status = 'converted'
    where release_id = p_release and status in ('pending', 'new', 'concierge');
    perform public.rz_notify(
      v_owner, p_release,
      coalesce(v_title, 'Your project') || ' is approved. Open the shared workspace.',
      'project_approved', '/workspace/' || p_release::text, 'client'
    );
  else
    perform public.rz_notify(v_owner, p_release, coalesce(v_title, 'Your project') || ' is now ' || replace(p_status, '_', ' ') || '.');
  end if;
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

revoke all on function public.rz_set_client_status(uuid, text) from public;
grant execute on function public.rz_set_client_status(uuid, text) to authenticated;
