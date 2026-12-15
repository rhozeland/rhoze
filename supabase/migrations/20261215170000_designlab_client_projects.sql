-- Client projects, roadmap, files, Creator Board, Square, and the RhozeOS handoff.
-- Money columns are readable by the owner and the team only. Public views omit them.

alter table public.releases add column if not exists kind text not null default 'creator';
alter table public.releases drop constraint if exists releases_kind_check;
alter table public.releases add constraint releases_kind_check check (kind in ('creator', 'client'));

alter table public.releases add column if not exists client_status text not null default 'brief';
alter table public.releases drop constraint if exists releases_client_status_check;
alter table public.releases add constraint releases_client_status_check check (client_status in ('brief', 'estimate_sent', 'deposit_pending', 'active', 'paused', 'completed', 'cancelled'));

alter table public.releases add column if not exists square_customer_id text;

alter table public.intake_requests add column if not exists release_id uuid references public.releases(id) on delete set null;
create index if not exists intake_requests_release_id_idx on public.intake_requests (release_id);

-- Public form inserts cannot attach themselves to a project.
drop policy if exists "Anyone submits intake" on public.intake_requests;
create policy "Anyone submits intake" on public.intake_requests
  for insert to anon, authenticated
  with check (
    status in ('pending', 'concierge')
    and paid_at is null and stripe_session_id is null and stripe_payment_intent_id is null
    and project_id is null and release_id is null and deposit_cents = 0 and total_cents = 0
    and length(contact_name) between 1 and 200
    and length(contact_email) between 3 and 320 and contact_email like '%@%'
    and (contact_phone is null or length(contact_phone) <= 40)
    and (message is null or length(message) <= 10000)
  );

create or replace function public.rz_release_reader(_rid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.releases r
    left join auth.users u on u.id = (select auth.uid())
    where r.id = _rid
      and (
        r.user_id = (select auth.uid())
        or public.is_team_member((select auth.uid()))
        or (
          u.email_confirmed_at is not null
          and exists (
            select 1 from public.release_team_members m
            where m.release_id = r.id and m.email is not null and lower(m.email) = lower(u.email)
          )
        )
      )
  );
$$;

revoke all on function public.rz_release_reader(uuid) from public;
grant execute on function public.rz_release_reader(uuid) to authenticated;

create table if not exists public.rz_phases (
  id uuid primary key default gen_random_uuid(),
  release_id uuid not null references public.releases(id) on delete cascade,
  position int not null,
  title text not null,
  starts_on date,
  due_on date,
  status text not null default 'upcoming' check (status in ('upcoming', 'in_progress', 'done')),
  allocated_cents bigint not null default 0
);
create index if not exists rz_phases_release_idx on public.rz_phases (release_id, position);

create table if not exists public.rz_milestones (
  id uuid primary key default gen_random_uuid(),
  release_id uuid not null references public.releases(id) on delete cascade,
  phase_id uuid references public.rz_phases(id) on delete set null,
  position int not null,
  title text not null,
  deliverable text,
  due_on date,
  completed_on date,
  status text not null default 'planned' check (status in ('planned', 'in_progress', 'submitted', 'approved', 'changes_requested', 'cancelled')),
  approval_required boolean not null default true,
  approved_by uuid,
  approved_at timestamptz,
  amount_cents bigint not null default 0,
  invoice_id uuid
);
create index if not exists rz_milestones_release_idx on public.rz_milestones (release_id, position);

create table if not exists public.rz_roadmap_versions (
  id uuid primary key default gen_random_uuid(),
  release_id uuid not null references public.releases(id) on delete cascade,
  version int not null,
  snapshot jsonb not null,
  created_by uuid,
  created_at timestamptz default now()
);
create index if not exists rz_roadmap_versions_release_idx on public.rz_roadmap_versions (release_id, version);

create table if not exists public.rz_tasks (
  id uuid primary key default gen_random_uuid(),
  milestone_id uuid references public.rz_milestones(id) on delete cascade,
  title text not null,
  done boolean default false,
  position int
);

create table if not exists public.rz_files (
  id uuid primary key default gen_random_uuid(),
  release_id uuid not null references public.releases(id) on delete cascade,
  milestone_id uuid references public.rz_milestones(id) on delete set null,
  kind text not null check (kind in ('reference', 'deliverable', 'board', 'update', 'contract')),
  storage_path text not null,
  name text,
  size_bytes bigint,
  uploaded_by uuid,
  audience text not null default 'team_and_client' check (audience in ('team', 'team_and_client', 'public')),
  created_at timestamptz default now()
);
create index if not exists rz_files_release_idx on public.rz_files (release_id);

create table if not exists public.rz_updates (
  id uuid primary key default gen_random_uuid(),
  release_id uuid not null references public.releases(id) on delete cascade,
  author_id uuid not null,
  body text,
  media jsonb default '[]'::jsonb,
  audience text not null default 'team_and_client' check (audience in ('team', 'team_and_client', 'public', 'supporters')),
  created_at timestamptz default now()
);
create index if not exists rz_updates_release_idx on public.rz_updates (release_id, created_at desc);

create table if not exists public.rz_boards (
  id uuid primary key,
  release_id uuid not null unique references public.releases(id) on delete cascade,
  name text not null default 'Creator Board',
  settings jsonb not null default '{}'::jsonb,
  created_at timestamptz default now()
);

create table if not exists public.rz_board_items (
  id uuid primary key default gen_random_uuid(),
  board_id uuid not null references public.rz_boards(id) on delete cascade,
  type text not null check (type in ('note', 'image', 'video', 'audio', 'link', 'color')),
  payload jsonb not null,
  x int,
  y int,
  created_at timestamptz default now()
);
create index if not exists rz_board_items_board_idx on public.rz_board_items (board_id);

create table if not exists public.rz_open_roles (
  id uuid primary key default gen_random_uuid(),
  release_id uuid not null references public.releases(id) on delete cascade,
  position int not null default 0,
  title text not null,
  headcount int not null default 1,
  timing text,
  amount_cents bigint,
  currency text default 'CAD',
  rate_unit text,
  discuss boolean not null default false,
  location text,
  responsibilities text,
  skills text
);
create index if not exists rz_open_roles_release_idx on public.rz_open_roles (release_id);

create table if not exists public.rz_estimates (
  id uuid primary key default gen_random_uuid(),
  release_id uuid not null references public.releases(id) on delete cascade,
  square_estimate_ref text,
  total_cents bigint not null,
  currency text not null default 'CAD',
  scope_summary text,
  status text not null default 'sent' check (status in ('draft', 'sent', 'accepted', 'declined', 'expired')),
  sent_at timestamptz,
  accepted_at timestamptz
);

create table if not exists public.rz_invoices (
  id uuid primary key default gen_random_uuid(),
  release_id uuid not null references public.releases(id) on delete cascade,
  kind text not null check (kind in ('deposit', 'milestone', 'change_order')),
  milestone_id uuid references public.rz_milestones(id) on delete set null,
  estimate_id uuid references public.rz_estimates(id) on delete set null,
  square_order_id text unique,
  square_invoice_id text unique,
  square_invoice_version int,
  public_url text,
  amount_cents bigint not null,
  currency text not null default 'CAD',
  status text not null default 'draft' check (status in ('draft', 'unpaid', 'scheduled', 'partially_paid', 'paid', 'canceled', 'refunded', 'failed')),
  due_on date,
  paid_at timestamptz,
  created_at timestamptz default now()
);
create index if not exists rz_invoices_release_idx on public.rz_invoices (release_id);

create table if not exists public.rz_payments (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.rz_invoices(id) on delete cascade,
  square_payment_id text unique not null,
  amount_cents bigint not null,
  status text not null,
  receipt_url text,
  card_brand text,
  last4 text,
  created_at timestamptz default now()
);

create table if not exists public.rz_square_events (
  event_id text primary key,
  type text,
  received_at timestamptz default now(),
  payload jsonb
);

create table if not exists public.rz_approvals (
  id uuid primary key default gen_random_uuid(),
  release_id uuid not null references public.releases(id) on delete cascade,
  subject text not null check (subject in ('estimate', 'roadmap_version', 'milestone', 'deliverable')),
  subject_id uuid not null,
  decision text not null check (decision in ('approved', 'changes_requested')),
  note text,
  user_id uuid not null,
  decided_at timestamptz default now()
);

create table if not exists public.rz_handoffs (
  id uuid primary key default gen_random_uuid(),
  release_id uuid not null references public.releases(id) on delete cascade,
  user_id uuid not null,
  snapshot_hash text not null,
  snapshot jsonb not null,
  selected jsonb not null default '{}'::jsonb,
  status text not null default 'issued' check (status in ('issued', 'used', 'imported', 'expired')),
  expires_at timestamptz not null,
  used_at timestamptz,
  rhozeos_project_id text,
  rhozeos_url text,
  created_at timestamptz default now()
);
create index if not exists rz_handoffs_release_idx on public.rz_handoffs (release_id);

create table if not exists public.rhozeos_links (
  rhozeland_user_id uuid primary key,
  rhozeos_user_id uuid,
  email text,
  linked_at timestamptz default now()
);

do $$
begin
  if exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'release_board_items') then
    alter table public.release_board_items drop constraint if exists release_board_items_kind_check;
    alter table public.release_board_items add constraint release_board_items_kind_check check (kind in ('note', 'image', 'audio', 'colour', 'link', 'video'));
  end if;
end $$;

-- Public projections. No money columns.
create or replace view public.rz_phases_public as
  select p.id, p.release_id, p.position, p.title, p.starts_on, p.due_on, p.status
  from public.rz_phases p
  join public.releases r on r.id = p.release_id
  where r.status = 'published';

create or replace view public.rz_milestones_public as
  select m.id, m.release_id, m.position, m.title, m.due_on, m.status
  from public.rz_milestones m
  join public.releases r on r.id = m.release_id
  where r.status = 'published';

create or replace view public.rz_open_roles_public as
  select o.id, o.release_id, o.position, o.title, o.headcount, o.timing, o.location, o.responsibilities, o.skills
  from public.rz_open_roles o
  join public.releases r on r.id = o.release_id
  where r.status = 'published';

grant select on public.rz_phases_public, public.rz_milestones_public, public.rz_open_roles_public to anon, authenticated;

-- Table access. Service role writes money. Clients read their own rows.
do $$
declare t text;
begin
  foreach t in array array['rz_phases','rz_milestones','rz_roadmap_versions','rz_tasks','rz_files','rz_updates','rz_boards','rz_board_items','rz_open_roles','rz_estimates','rz_invoices','rz_payments','rz_square_events','rz_approvals','rz_handoffs','rhozeos_links']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
end $$;

grant select, insert, update, delete on public.rz_phases, public.rz_milestones, public.rz_tasks, public.rz_files, public.rz_updates, public.rz_boards, public.rz_board_items, public.rz_roadmap_versions to authenticated;
grant select on public.rz_open_roles, public.rz_estimates, public.rz_invoices, public.rz_payments, public.rz_handoffs to authenticated;
grant insert on public.rz_approvals, public.rz_updates, public.rz_files to authenticated;
grant select on public.rhozeos_links to authenticated;

create policy rz_phases_read on public.rz_phases for select to authenticated using ((select public.rz_release_reader(release_id)));
create policy rz_phases_team on public.rz_phases for all to authenticated using ((select public.is_team_member((select auth.uid())))) with check ((select public.is_team_member((select auth.uid()))));
create policy rz_milestones_read on public.rz_milestones for select to authenticated using ((select public.rz_release_reader(release_id)));
create policy rz_milestones_team on public.rz_milestones for all to authenticated using ((select public.is_team_member((select auth.uid())))) with check ((select public.is_team_member((select auth.uid()))));
create policy rz_tasks_read on public.rz_tasks for select to authenticated using (exists (select 1 from public.rz_milestones m where m.id = milestone_id and (select public.rz_release_reader(m.release_id))));
create policy rz_tasks_team on public.rz_tasks for all to authenticated using ((select public.is_team_member((select auth.uid())))) with check ((select public.is_team_member((select auth.uid()))));
create policy rz_files_read on public.rz_files for select to authenticated using ((select public.rz_release_reader(release_id)));
create policy rz_files_write on public.rz_files for insert to authenticated with check ((select public.rz_release_reader(release_id)) and uploaded_by = (select auth.uid()));
create policy rz_files_team on public.rz_files for all to authenticated using ((select public.is_team_member((select auth.uid())))) with check ((select public.is_team_member((select auth.uid()))));
create policy rz_updates_read on public.rz_updates for select to authenticated using ((select public.rz_release_reader(release_id)));
create policy rz_updates_write on public.rz_updates for insert to authenticated with check (author_id = (select auth.uid()) and (select public.rz_release_reader(release_id)) and audience in ('team', 'team_and_client'));
create policy rz_updates_team on public.rz_updates for all to authenticated using ((select public.is_team_member((select auth.uid())))) with check ((select public.is_team_member((select auth.uid()))));
create policy rz_boards_read on public.rz_boards for select to authenticated using ((select public.rz_release_reader(release_id)));
create policy rz_boards_write on public.rz_boards for all to authenticated using ((select public.rz_release_reader(release_id))) with check ((select public.rz_release_reader(release_id)));
create policy rz_board_items_read on public.rz_board_items for select to authenticated using (exists (select 1 from public.rz_boards b where b.id = board_id and (select public.rz_release_reader(b.release_id))));
create policy rz_board_items_write on public.rz_board_items for all to authenticated using (exists (select 1 from public.rz_boards b where b.id = board_id and (select public.rz_release_reader(b.release_id)))) with check (exists (select 1 from public.rz_boards b where b.id = board_id and (select public.rz_release_reader(b.release_id))));
create policy rz_roles_read on public.rz_open_roles for select to authenticated using ((select public.rz_release_reader(release_id)));
create policy rz_roles_team on public.rz_open_roles for all to authenticated using ((select public.is_team_member((select auth.uid())))) with check ((select public.is_team_member((select auth.uid()))));
create policy rz_estimates_read on public.rz_estimates for select to authenticated using ((select public.rz_release_reader(release_id)));
create policy rz_invoices_read on public.rz_invoices for select to authenticated using ((select public.rz_release_reader(release_id)));
create policy rz_payments_read on public.rz_payments for select to authenticated using (exists (select 1 from public.rz_invoices i where i.id = invoice_id and (select public.rz_release_reader(i.release_id))));
create policy rz_handoffs_read on public.rz_handoffs for select to authenticated using (user_id = (select auth.uid()) or (select public.is_team_member((select auth.uid()))));
create policy rz_links_read on public.rhozeos_links for select to authenticated using (rhozeland_user_id = (select auth.uid()));
create policy rz_approvals_write on public.rz_approvals for insert to authenticated with check (user_id = (select auth.uid()) and (select public.rz_release_reader(release_id)));
create policy rz_approvals_read on public.rz_approvals for select to authenticated using ((select public.rz_release_reader(release_id)));
create policy rz_versions_read on public.rz_roadmap_versions for select to authenticated using ((select public.rz_release_reader(release_id)));
create policy rz_versions_team on public.rz_roadmap_versions for insert to authenticated with check ((select public.is_team_member((select auth.uid()))));

grant select on public.rz_approvals, public.rz_roadmap_versions to authenticated;

create policy intake_party_read on public.intake_requests for select to authenticated
  using (
    (select public.is_team_member((select auth.uid())))
    or exists (select 1 from public.releases r where r.id = release_id and r.user_id = (select auth.uid()))
  );

insert into storage.buckets (id, name, public) values ('rz-files', 'rz-files', false) on conflict (id) do nothing;

create policy rz_files_storage_read on storage.objects for select to authenticated
  using (bucket_id = 'rz-files' and (select public.rz_release_reader((storage.foldername(name))[1]::uuid)));
create policy rz_files_storage_write on storage.objects for insert to authenticated
  with check (bucket_id = 'rz-files' and (select public.rz_release_reader((storage.foldername(name))[1]::uuid)));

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
  v_publish boolean;
begin
  if (select auth.uid()) is null then raise exception 'sign in required'; end if;
  v_intent := case when p_data->>'intent' = 'hire' then 'hire' else 'create' end;
  v_publish := coalesce((p_data->>'publish')::boolean, false) and v_intent = 'create' and p_data->'answers'->>'visibility' = 'public';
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
    kind = case when v_intent = 'hire' then 'client' else 'creator' end,
    client_status = 'brief',
    user_id = coalesce(user_id, (select auth.uid()))
  where id = v_id;

  insert into public.intake_requests (contact_name, contact_email, cart, message, status, release_id)
  values (
    left(coalesce(nullif(p_data->>'creator_name', ''), 'Rhozeland client'), 200),
    left(coalesce(p_data->>'creator_email', ''), 320),
    jsonb_build_object('flow', 'designlab', 'intent', v_intent, 'call_slot', p_data->>'call_slot', 'help', p_data->'help', 'reference_link', p_data->>'reference_link', 'roles', p_data->'roles'),
    left(coalesce(p_data->>'message', ''), 10000),
    'pending',
    v_id
  ) returning id into v_intake;

  if coalesce(p_data->>'reference_link', '') ~* '^https?://' then
    insert into public.rz_files (release_id, kind, storage_path, name, audience, uploaded_by)
    values (v_id, 'reference', 'external', left(p_data->>'reference_link', 500), 'team_and_client', (select auth.uid()));
  end if;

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

  for v_person in select jsonb_array_elements_text(coalesce(p_data->'people', '[]'::jsonb)) loop
    insert into public.release_team_members (release_id, display_name, email)
    values (v_id, left(split_part(v_person, '@', 1), 80), case when v_person like '%@%' then left(v_person, 200) else null end);
  end loop;

  if jsonb_array_length(coalesce(p_data->'milestones', '[]'::jsonb)) > 0 then
    insert into public.rz_phases (release_id, position, title, status)
    values (v_id, 1, left(p_data->'milestones'->0->>'title', 120), 'upcoming');
    insert into public.rz_milestones (release_id, phase_id, position, title, deliverable, status)
    select v_id, p.id, 1, p.title, '', 'planned' from public.rz_phases p where p.release_id = v_id order by p.position limit 1;
  end if;

  insert into public.rz_boards (id, release_id) values (v_id, v_id) on conflict (id) do nothing;

  if v_publish then
    perform public.release_publish(p_token, v_id);
  end if;

  return jsonb_build_object('release_id', v_id, 'intake_id', v_intake);
end $$;

revoke all on function public.rz_finalize_project(text, jsonb) from public;
grant execute on function public.rz_finalize_project(text, jsonb) to authenticated;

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
  end if;
end $$;

revoke all on function public.rz_decide(uuid, text, uuid, text, text) from public;
grant execute on function public.rz_decide(uuid, text, uuid, text, text) to authenticated;

create or replace function public.rz_paste_estimate(p_release uuid, p_ref text, p_total_cents bigint, p_summary text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare v_id uuid;
begin
  if not public.is_team_member((select auth.uid())) then raise exception 'team only'; end if;
  insert into public.rz_estimates (release_id, square_estimate_ref, total_cents, scope_summary, status, sent_at)
  values (p_release, left(p_ref, 500), greatest(0, p_total_cents), left(coalesce(p_summary, ''), 2000), 'sent', now())
  returning id into v_id;
  update public.releases set client_status = 'estimate_sent' where id = p_release and kind = 'client';
  return v_id;
end $$;

revoke all on function public.rz_paste_estimate(uuid, text, bigint, text) from public;
grant execute on function public.rz_paste_estimate(uuid, text, bigint, text) to authenticated;

-- RhozeOS waitlist. Visitors can add a row. Nobody can read the list from the public site.
create table if not exists public.rhozeos_waitlist (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  role text not null,
  link text,
  source text,
  created_at timestamptz not null default now(),
  constraint rhozeos_waitlist_email_key unique (email),
  constraint rhozeos_waitlist_email_shape check (email = lower(email) and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 254),
  constraint rhozeos_waitlist_name_len check (char_length(btrim(name)) between 1 and 80),
  constraint rhozeos_waitlist_role check (role in ('artist', 'brand', 'backer')),
  constraint rhozeos_waitlist_link_len check (link is null or char_length(link) <= 300),
  constraint rhozeos_waitlist_source_len check (source is null or char_length(source) <= 40)
);

alter table public.rhozeos_waitlist enable row level security;

drop policy if exists rhozeos_waitlist_insert on public.rhozeos_waitlist;
create policy rhozeos_waitlist_insert on public.rhozeos_waitlist
  for insert to anon, authenticated
  with check (true);

revoke all on public.rhozeos_waitlist from public, anon, authenticated;
grant insert on public.rhozeos_waitlist to anon, authenticated;

-- Client portal tables. Same statements as docs/apply_portal.sql.
-- Client portal. Run this in the Lovable SQL editor if the portal tables are missing.
-- Clients read only their own projects. The team reads all of them.
-- Points are a thank-you balance. They are not a coin.

update public.releases set client_status = case client_status
  when 'brief' then 'submitted'
  when 'estimate_sent' then 'proposal_sent'
  when 'deposit_pending' then 'accepted'
  when 'active' then 'in_production'
  when 'completed' then 'complete'
  else client_status
end
where kind = 'client';

alter table public.releases drop constraint if exists releases_client_status_check;
alter table public.releases add constraint releases_client_status_check
  check (client_status in (
    'submitted', 'in_review', 'proposal_sent', 'accepted', 'deposit_paid',
    'in_production', 'delivered', 'complete', 'paused', 'cancelled',
    'brief', 'estimate_sent', 'deposit_pending', 'active', 'completed'
  ));

alter table public.rz_invoices drop constraint if exists rz_invoices_kind_check;
alter table public.rz_invoices add constraint rz_invoices_kind_check
  check (kind in ('deposit', 'milestone', 'change_order', 'balance'));
alter table public.rz_invoices add column if not exists discount_cents bigint not null default 0;

create table if not exists public.rz_proposals (
  id uuid primary key default gen_random_uuid(),
  release_id uuid not null references public.releases(id) on delete cascade,
  scope text not null default '',
  roadmap jsonb not null default '[]'::jsonb,
  price_cents bigint not null check (price_cents >= 0),
  currency text not null default 'CAD',
  status text not null default 'draft' check (status in ('draft', 'sent', 'accepted')),
  created_by uuid,
  created_at timestamptz not null default now()
);
create index if not exists rz_proposals_release_idx on public.rz_proposals (release_id, created_at desc);

create table if not exists public.rz_messages (
  id uuid primary key default gen_random_uuid(),
  release_id uuid not null references public.releases(id) on delete cascade,
  author_id uuid not null,
  body text not null default '',
  attachment_path text,
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index if not exists rz_messages_release_idx on public.rz_messages (release_id, created_at);

create table if not exists public.rz_deliverables (
  id uuid primary key default gen_random_uuid(),
  release_id uuid not null references public.releases(id) on delete cascade,
  title text not null,
  kind text not null default 'image' check (kind in ('video', 'image', 'file')),
  status text not null default 'in_review' check (status in ('in_review', 'approved', 'changes_requested')),
  created_at timestamptz not null default now()
);

create table if not exists public.rz_deliverable_versions (
  id uuid primary key default gen_random_uuid(),
  deliverable_id uuid not null references public.rz_deliverables(id) on delete cascade,
  version int not null,
  storage_path text,
  note text,
  created_at timestamptz not null default now()
);

create table if not exists public.rz_timecode_comments (
  id uuid primary key default gen_random_uuid(),
  version_id uuid not null references public.rz_deliverable_versions(id) on delete cascade,
  author_id uuid not null,
  body text not null,
  timecode_ms int,
  created_at timestamptz not null default now()
);

create table if not exists public.rz_points_ledger (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  kind text not null check (kind in ('pay_on_time', 'approve_prompt', 'complete_project', 'testimonial', 'share', 'refer', 'redeem')),
  reference text not null,
  points int not null,
  applied_invoice_id uuid,
  created_at timestamptz not null default now(),
  unique (user_id, kind, reference)
);

create table if not exists public.rz_notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  release_id uuid references public.releases(id) on delete cascade,
  body text not null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists rz_notifications_user_idx on public.rz_notifications (user_id, created_at desc);

alter table public.rz_proposals enable row level security;
alter table public.rz_messages enable row level security;
alter table public.rz_deliverables enable row level security;
alter table public.rz_deliverable_versions enable row level security;
alter table public.rz_timecode_comments enable row level security;
alter table public.rz_points_ledger enable row level security;
alter table public.rz_notifications enable row level security;

drop policy if exists rz_proposals_read on public.rz_proposals;
create policy rz_proposals_read on public.rz_proposals for select to authenticated
  using (public.rz_release_reader(release_id));
drop policy if exists rz_messages_read on public.rz_messages;
create policy rz_messages_read on public.rz_messages for select to authenticated
  using (public.rz_release_reader(release_id));
drop policy if exists rz_messages_write on public.rz_messages;
create policy rz_messages_write on public.rz_messages for insert to authenticated
  with check (public.rz_release_reader(release_id) and author_id = (select auth.uid()));
drop policy if exists rz_deliverables_read on public.rz_deliverables;
create policy rz_deliverables_read on public.rz_deliverables for select to authenticated
  using (public.rz_release_reader(release_id));
drop policy if exists rz_versions_read on public.rz_deliverable_versions;
create policy rz_versions_read on public.rz_deliverable_versions for select to authenticated
  using (exists (
    select 1 from public.rz_deliverables d
    where d.id = deliverable_id and public.rz_release_reader(d.release_id)
  ));
drop policy if exists rz_comments_read on public.rz_timecode_comments;
create policy rz_comments_read on public.rz_timecode_comments for select to authenticated
  using (exists (
    select 1 from public.rz_deliverable_versions v
    join public.rz_deliverables d on d.id = v.deliverable_id
    where v.id = version_id and public.rz_release_reader(d.release_id)
  ));
drop policy if exists rz_points_read on public.rz_points_ledger;
create policy rz_points_read on public.rz_points_ledger for select to authenticated
  using (user_id = (select auth.uid()) or public.is_team_member((select auth.uid())));
drop policy if exists rz_notifications_read on public.rz_notifications;
create policy rz_notifications_read on public.rz_notifications for select to authenticated
  using (user_id = (select auth.uid()));

-- Email is a separate service. These rows are the in-app bell either way.
create or replace function public.rz_notify(p_user uuid, p_release uuid, p_body text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_user is null or length(btrim(coalesce(p_body, ''))) = 0 then return; end if;
  insert into public.rz_notifications (user_id, release_id, body) values (p_user, p_release, left(p_body, 280));
end $$;

create or replace function public.rz_award_points(p_user uuid, p_kind text, p_ref text, p_points int)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_user is null or p_points = 0 then return; end if;
  insert into public.rz_points_ledger (user_id, kind, reference, points)
  values (p_user, p_kind, left(p_ref, 120), p_points)
  on conflict (user_id, kind, reference) do nothing;
end $$;

create or replace function public.rz_set_client_status(p_release uuid, p_status text)
returns void language plpgsql security definer set search_path = public as $$
declare v_owner uuid; v_title text;
begin
  if not public.is_team_member((select auth.uid())) then raise exception 'team only'; end if;
  if p_status not in ('submitted','in_review','proposal_sent','accepted','deposit_paid','in_production','delivered','complete','paused','cancelled') then
    raise exception 'bad status';
  end if;
  update public.releases set client_status = p_status where id = p_release and kind = 'client'
    returning user_id, title into v_owner, v_title;
  perform public.rz_notify(v_owner, p_release, coalesce(v_title, 'Your project') || ' is now ' || replace(p_status, '_', ' ') || '.');
  if p_status = 'complete' then
    perform public.rz_award_points(v_owner, 'complete_project', p_release::text, 80);
  end if;
end $$;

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
  select p_release, 'deposit', greatest(0, p_price_cents), 'CAD', 'unpaid'
  where not exists (select 1 from public.rz_invoices where release_id = p_release and kind = 'deposit' and status <> 'canceled');
  perform public.rz_notify(v_owner, p_release, 'A proposal is ready to review.');
  return v_id;
end $$;

create or replace function public.rz_accept_proposal(p_release uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.rz_release_reader(p_release) then raise exception 'not allowed'; end if;
  if public.is_team_member((select auth.uid())) is not true and not exists (
    select 1 from public.releases where id = p_release and user_id = (select auth.uid())
  ) then raise exception 'not allowed'; end if;
  update public.rz_proposals set status = 'accepted' where release_id = p_release and status = 'sent';
  update public.releases set client_status = 'accepted' where id = p_release and kind = 'client';
end $$;

-- Square webhook calls this after a deposit payment. It starts the work and thanks the client.
create or replace function public.rz_on_deposit_paid(p_release uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_owner uuid;
begin
  update public.releases set client_status = 'in_production' where id = p_release and kind = 'client' returning user_id into v_owner;
  perform public.rz_award_points(v_owner, 'pay_on_time', p_release::text || ':deposit', 40);
  perform public.rz_notify(v_owner, p_release, 'Your deposit is in. The project is in production.');
end $$;

revoke all on function public.rz_notify(uuid, uuid, text) from public;
revoke all on function public.rz_award_points(uuid, text, text, int) from public;
revoke all on function public.rz_set_client_status(uuid, text) from public;
revoke all on function public.rz_send_proposal(uuid, text, jsonb, bigint) from public;
revoke all on function public.rz_accept_proposal(uuid) from public;
revoke all on function public.rz_on_deposit_paid(uuid) from public;
grant execute on function public.rz_set_client_status(uuid, text) to authenticated;
grant execute on function public.rz_send_proposal(uuid, text, jsonb, bigint) to authenticated;
grant execute on function public.rz_accept_proposal(uuid) to authenticated;
grant execute on function public.rz_on_deposit_paid(uuid) to service_role;

do $$ begin
  alter publication supabase_realtime add table public.rz_messages;
exception when others then null;
end $$;
