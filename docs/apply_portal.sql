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
