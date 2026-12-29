-- Client workspace apply file. Run this once in the Lovable SQL editor.
-- Order: this file only. It already includes the Dec 18 approval handoff,
-- owner reads, Square invoice kinds, Drive columns, calls, and notifications.
-- Do not replay email queues. Do not create Square invoices from SQL.
-- Safe to re-run.

-- Client workspace: owners see their projects, Square invoices stay idempotent,
-- Drive folders stay on the project, calls stay tied to the release, and
-- messages notify the other side. Safe to re-run. Does not send email or
-- create Square invoices.

-- Start briefs wait for approval. pending_approval must be a legal status.
alter table public.releases drop constraint if exists releases_client_status_check;
alter table public.releases add constraint releases_client_status_check
  check (client_status in (
    'submitted', 'in_review', 'proposal_sent', 'accepted', 'deposit_paid',
    'in_production', 'delivered', 'complete', 'paused', 'cancelled',
    'brief', 'estimate_sent', 'deposit_pending', 'active', 'completed',
    'pending_approval', 'paid'
  ));

-- One Drive folder per project. The client never picks this id.
alter table public.releases add column if not exists drive_folder_id text;
alter table public.releases add column if not exists drive_folder_url text;

-- Drive file metadata on the existing files table. Storage remains the fallback.
alter table public.rz_files add column if not exists drive_file_id text;
alter table public.rz_files add column if not exists web_view_link text;
alter table public.rz_files add column if not exists mime_type text;

-- Clients may only add a shared file whose bytes sit in this project's folder.
drop policy if exists rz_files_write on public.rz_files;
create policy rz_files_write on public.rz_files for insert to authenticated
with check (
  (select public.rz_release_reader(release_id))
  and uploaded_by = (select auth.uid())
  and audience = 'team_and_client'
  and storage_path like (release_id::text || '/%')
  and position('..' in storage_path) = 0
  and position(chr(92) in storage_path) = 0
);

-- Clients see shared files only. Team members still see team-only rows.
drop policy if exists rz_files_read on public.rz_files;
create policy rz_files_read on public.rz_files for select to authenticated
using (
  (select public.rz_release_reader(release_id))
  and (
    audience in ('team_and_client', 'public')
    or (select public.is_team_member((select auth.uid())))
  )
);

-- Storage follows the same audience rule, so a guessed path cannot open a team file.
-- Drive copies land at {release}/open-{file id} and stay tied to that row.
drop policy if exists rz_files_storage_read on storage.objects;
create policy rz_files_storage_read on storage.objects for select to authenticated
using (
  bucket_id = 'rz-files'
  and (select public.rz_release_reader((storage.foldername(name))[1]::uuid))
  and (
    (select public.is_team_member((select auth.uid())))
    or exists (
      select 1 from public.rz_files f
      where f.release_id = (storage.foldername(name))[1]::uuid
        and (f.storage_path = name or name = (storage.foldername(name))[1] || '/open-' || f.id::text)
        and f.audience in ('team_and_client', 'public')
    )
  )
);

-- One email key, so a repeated payment event cannot send the same note twice.
create table if not exists public.rz_mail_keys (
  idempotency_key text primary key,
  created_at timestamptz not null default now()
);
alter table public.rz_mail_keys enable row level security;
revoke all on public.rz_mail_keys from public, anon, authenticated;
grant select, insert, delete on public.rz_mail_keys to service_role;

-- Calendar event ids live on the booking, not in the browser.
alter table public.bookings add column if not exists google_event_id text;
alter table public.bookings add column if not exists meet_url text;

-- Full payment up front. deposit stays as an alias for older rows.
alter table public.rz_invoices drop constraint if exists rz_invoices_kind_check;
alter table public.rz_invoices add constraint rz_invoices_kind_check
  check (kind in ('deposit', 'full_upfront', 'milestone', 'change_order', 'balance'));

-- Owners can read their own unpublished projects. Team and published reads stay.
drop policy if exists "Owners read own releases" on public.releases;
create policy "Owners read own releases" on public.releases
  for select to authenticated
  using (user_id = (select auth.uid()));

-- Team writes deliverables. Clients only read and decide.
drop policy if exists rz_deliverables_team on public.rz_deliverables;
create policy rz_deliverables_team on public.rz_deliverables
  for all to authenticated
  using ((select public.is_team_member((select auth.uid()))))
  with check ((select public.is_team_member((select auth.uid()))));

drop policy if exists rz_versions_team on public.rz_deliverable_versions;
create policy rz_versions_team on public.rz_deliverable_versions
  for all to authenticated
  using ((select public.is_team_member((select auth.uid()))))
  with check ((select public.is_team_member((select auth.uid()))));

grant select, insert, update on public.rz_deliverables, public.rz_deliverable_versions to authenticated;

-- New accounts keep the name they typed, and get a client role only.
-- Client is not a team role. is_team_member stays admin and employee.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name, alias, email)
  values (
    NEW.id,
    coalesce(
      nullif(NEW.raw_user_meta_data->>'display_name', ''),
      nullif(NEW.raw_user_meta_data->>'full_name', ''),
      NEW.email
    ),
    nullif(NEW.raw_user_meta_data->>'alias', ''),
    NEW.email
  )
  on conflict (id) do update set
    display_name = coalesce(nullif(public.profiles.display_name, ''), excluded.display_name),
    email = coalesce(public.profiles.email, excluded.email);
  insert into public.user_roles (user_id, role)
  values (NEW.id, 'client')
  on conflict (user_id, role) do nothing;
  return NEW;
end;
$$;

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

-- Dashboard list. Owner-scoped. Includes /start briefs stored as creator drafts.
create or replace function public.rz_my_client_projects()
returns table (
  id uuid,
  title text,
  client_status text,
  cover_url text,
  kind text,
  status text,
  answers jsonb,
  updated_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select r.id, r.title, r.client_status, r.cover_url, r.kind, r.status, r.answers, r.updated_at
  from public.releases r
  where (select auth.uid()) is not null
    and r.user_id = (select auth.uid())
    and r.status <> 'archived'
    and (
      r.kind = 'client'
      or r.answers->>'flow' = 'designlab'
      or r.client_status = 'pending_approval'
    )
  order by r.updated_at desc;
$$;

revoke all on function public.rz_my_client_projects() from public;
grant execute on function public.rz_my_client_projects() to authenticated;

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
    returning user_id, title into v_owner, v_title;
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
    'submitted','in_review','proposal_sent','accepted','deposit_paid','paid','in_production','delivered','complete','paused','cancelled',
    'brief','estimate_sent','deposit_pending','active','completed','pending_approval'
  ) then
    raise exception 'bad status';
  end if;
  select client_status into v_prev from public.releases where id = p_release and kind = 'client';
  update public.releases
  set client_status = p_status
  where id = p_release and kind = 'client'
  returning user_id, title, assigned_to into v_owner, v_title, v_assignee;
  if v_prev in ('pending_approval', 'brief') and p_status not in ('pending_approval', 'brief', 'cancelled') then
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

-- Proposal writes a 100 percent CAD invoice row. Square publish happens in the edge function.
create or replace function public.rz_send_proposal(p_release uuid, p_scope text, p_roadmap jsonb, p_price_cents bigint)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_owner uuid;
begin
  if not public.is_team_member((select auth.uid())) then raise exception 'team only'; end if;
  insert into public.rz_proposals (release_id, scope, roadmap, price_cents, status, created_by)
  values (p_release, left(coalesce(p_scope, ''), 4000), coalesce(p_roadmap, '[]'::jsonb), greatest(0, p_price_cents), 'sent', (select auth.uid()))
  returning id into v_id;
  update public.releases set client_status = 'proposal_sent' where id = p_release and kind = 'client' returning user_id into v_owner;
  insert into public.rz_invoices (release_id, kind, amount_cents, currency, status)
  select p_release, 'full_upfront', greatest(0, p_price_cents), 'CAD', 'unpaid'
  where not exists (
    select 1 from public.rz_invoices
    where release_id = p_release and kind in ('deposit', 'full_upfront') and status <> 'canceled'
  );
  update public.rz_invoices
  set amount_cents = greatest(0, p_price_cents), kind = 'full_upfront'
  where release_id = p_release and kind in ('deposit', 'full_upfront') and status in ('draft', 'unpaid') and square_invoice_id is null;
  perform public.rz_notify(v_owner, p_release, 'A proposal is ready to review.', 'proposal', '/workspace/' || p_release::text, 'client');
  return v_id;
end $$;

revoke all on function public.rz_send_proposal(uuid, text, jsonb, bigint) from public;
grant execute on function public.rz_send_proposal(uuid, text, jsonb, bigint) to authenticated;

-- Square webhook calls this after the full payment. Work starts, and the client is thanked.
create or replace function public.rz_on_deposit_paid(p_release uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_owner uuid;
begin
  update public.releases set client_status = 'in_production' where id = p_release and kind = 'client' returning user_id into v_owner;
  perform public.rz_award_points(v_owner, 'pay_on_time', p_release::text || ':full', 40);
  perform public.rz_notify(v_owner, p_release, 'Your payment is in. The project is in production.', 'payment', '/workspace/' || p_release::text, 'client');
end $$;

revoke all on function public.rz_on_deposit_paid(uuid) from public;
grant execute on function public.rz_on_deposit_paid(uuid) to service_role;

-- Team posts a deliverable the client can approve.
create or replace function public.rz_post_deliverable(p_release uuid, p_title text, p_kind text, p_path text, p_note text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare v_id uuid; v_owner uuid; v_title text; v_kind text;
begin
  if not public.is_team_member((select auth.uid())) then raise exception 'team only'; end if;
  v_kind := case when p_kind in ('video', 'image', 'file') then p_kind else 'file' end;
  insert into public.rz_deliverables (release_id, title, kind, status)
  values (p_release, left(coalesce(nullif(btrim(p_title), ''), 'Deliverable'), 160), v_kind, 'in_review')
  returning id into v_id;
  insert into public.rz_deliverable_versions (deliverable_id, version, storage_path, note)
  values (v_id, 1, nullif(left(coalesce(p_path, ''), 500), ''), left(coalesce(p_note, ''), 2000));
  select user_id, title into v_owner, v_title from public.releases where id = p_release;
  perform public.rz_notify(v_owner, p_release, coalesce(v_title, 'Your project') || ' has a new deliverable.', 'deliverable', '/workspace/' || p_release::text || '?tab=deliverables', 'client');
  return v_id;
end $$;

revoke all on function public.rz_post_deliverable(uuid, text, text, text, text) from public;
grant execute on function public.rz_post_deliverable(uuid, text, text, text, text) to authenticated;

-- Team posts an update the client can read.
create or replace function public.rz_post_update(p_release uuid, p_body text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare v_id uuid; v_owner uuid; v_title text;
begin
  if not public.is_team_member((select auth.uid())) then raise exception 'team only'; end if;
  if length(btrim(coalesce(p_body, ''))) = 0 then raise exception 'empty update'; end if;
  insert into public.rz_updates (release_id, author_id, body, audience)
  values (p_release, (select auth.uid()), left(btrim(p_body), 4000), 'team_and_client')
  returning id into v_id;
  select user_id, title into v_owner, v_title from public.releases where id = p_release;
  perform public.rz_notify(v_owner, p_release, coalesce(v_title, 'Your project') || ': ' || left(btrim(p_body), 180), 'update', '/workspace/' || p_release::text || '?tab=updates', 'client');
  return v_id;
end $$;

revoke all on function public.rz_post_update(uuid, text) from public;
grant execute on function public.rz_post_update(uuid, text) to authenticated;

-- Client decisions cover milestones and deliverables.
create or replace function public.rz_decide(p_release uuid, p_subject text, p_subject_id uuid, p_decision text, p_note text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if (select auth.uid()) is null or not public.rz_release_reader(p_release) then raise exception 'not allowed'; end if;
  if p_decision not in ('approved', 'changes_requested') then raise exception 'bad decision'; end if;
  insert into public.rz_approvals (release_id, subject, subject_id, decision, note, user_id)
  values (p_release, p_subject, p_subject_id, p_decision, left(coalesce(p_note, ''), 2000), (select auth.uid()));
  if p_subject = 'milestone' then
    update public.rz_milestones set
      status = case when p_decision = 'approved' then 'approved' else 'changes_requested' end,
      approved_by = case when p_decision = 'approved' then (select auth.uid()) else approved_by end,
      approved_at = case when p_decision = 'approved' then now() else approved_at end
    where id = p_subject_id and release_id = p_release;
  elsif p_subject = 'deliverable' then
    update public.rz_deliverables set
      status = case when p_decision = 'approved' then 'approved' else 'changes_requested' end
    where id = p_subject_id and release_id = p_release;
  end if;
end $$;

revoke all on function public.rz_decide(uuid, text, uuid, text, text) from public;
grant execute on function public.rz_decide(uuid, text, uuid, text, text) to authenticated;

-- Team stores the Drive folder on the project. Clients never pass a folder id.
create or replace function public.rz_set_drive_folder(p_release uuid, p_folder_id text, p_folder_url text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_team_member((select auth.uid())) then raise exception 'team only'; end if;
  if p_folder_id is null or p_folder_id !~ '^[a-zA-Z0-9_-]{10,128}$' then raise exception 'bad folder'; end if;
  update public.releases
  set drive_folder_id = p_folder_id,
      drive_folder_url = nullif(left(coalesce(p_folder_url, ''), 500), '')
  where id = p_release;
end $$;

revoke all on function public.rz_set_drive_folder(uuid, text, text) from public;
grant execute on function public.rz_set_drive_folder(uuid, text, text) to authenticated;

-- A workspace message notifies the other side. Email is a separate, non-blocking step.
create or replace function public.rz_on_message()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare v_owner uuid; v_assignee uuid; v_title text; v_team uuid;
begin
  select user_id, assigned_to, title into v_owner, v_assignee, v_title
  from public.releases where id = NEW.release_id;
  if NEW.author_id is not distinct from v_owner then
    v_team := v_assignee;
    if v_team is null then
      select ur.user_id into v_team from public.user_roles ur where ur.role = 'admin' limit 1;
    end if;
    if v_team is not null then
      perform public.rz_notify(v_team, NEW.release_id, coalesce(v_title, 'A project') || ': new client message.', 'project_message', '/workspace/' || NEW.release_id::text || '?tab=messages', 'team');
    end if;
  elsif v_owner is not null then
    perform public.rz_notify(v_owner, NEW.release_id, coalesce(v_title, 'Your project') || ': Rhozeland sent a message.', 'project_message', '/workspace/' || NEW.release_id::text || '?tab=messages', 'client');
  end if;
  return NEW;
end $$;

drop trigger if exists trg_rz_message_notify on public.rz_messages;
create trigger trg_rz_message_notify
  after insert on public.rz_messages
  for each row execute function public.rz_on_message();

-- Team can read calls for a project they can open. Clients already use my_project_calls.
create or replace function public.rz_project_calls(p_release uuid)
returns table (booking_id uuid, slot_start timestamptz, slot_end timestamptz, meet_url text, status text)
language sql
stable
security definer
set search_path = public
as $$
  select b.id, b.slot_start, b.slot_end, b.meet_url, b.status
  from public.bookings b
  where public.rz_release_reader(p_release)
    and b.release_id = p_release
    and b.status <> 'cancelled'
  order by b.slot_start;
$$;

revoke all on function public.rz_project_calls(uuid) from public;
grant execute on function public.rz_project_calls(uuid) to authenticated;
