-- Client workspace Phase 1 apply file. Run this once in the Lovable SQL editor.
-- Order: after 20261230000000_client_workspace.sql, and after main through drizzle 0071 / 20261230070000_team_member_ids.sql.
-- Matching drizzle file: drizzle/migrations/0073_client_workspace_phase1.sql
-- Matching supabase files: 20261231000000_client_workspace_phase1.sql, 20261231010000_workspace_chat_read.sql, 20261231020000_workspace_media_read.sql
-- Does not send email, create Square invoices, or replay queues. Safe to re-run.

-- Client workspace Phase 1. Estimate first, invoice only after approval,
-- Drive folder sync, email kill switch, and deadline reminders.
-- Safe to re-run. Does not send email or create Square invoices.

-- Existing rz_proposals stays the one estimate record. rz_estimates is unused.
alter table public.rz_proposals drop constraint if exists rz_proposals_status_check;
alter table public.rz_proposals add constraint rz_proposals_status_check
  check (status in ('draft', 'sent', 'accepted', 'revision_requested', 'expired', 'superseded'));

alter table public.rz_proposals add column if not exists line_items jsonb not null default '[]'::jsonb;
alter table public.rz_proposals add column if not exists valid_until date;
alter table public.rz_proposals add column if not exists tax_cents bigint not null default 0;
alter table public.rz_proposals add column if not exists version_num int not null default 1;
alter table public.rz_proposals add column if not exists approved_at timestamptz;
alter table public.rz_proposals add column if not exists approved_by uuid;
alter table public.rz_proposals add column if not exists revision_note text;

alter table public.rz_invoices add column if not exists proposal_id uuid references public.rz_proposals(id) on delete set null;
alter table public.rz_invoices add column if not exists square_payment_id text;
alter table public.rz_invoices add column if not exists receipt_url text;
alter table public.rz_invoices add column if not exists pay_lock_at timestamptz;

alter table public.releases add column if not exists email_notifications_enabled boolean not null default false;

alter table public.rz_files add column if not exists drive_parent_id text;
alter table public.rz_files add column if not exists relative_path text;
alter table public.rz_files add column if not exists thumbnail_url text;
alter table public.rz_files add column if not exists is_folder boolean not null default false;
alter table public.rz_files add column if not exists modified_at timestamptz;
alter table public.rz_files add column if not exists deleted_at timestamptz;

create unique index if not exists rz_files_drive_uidx
  on public.rz_files (release_id, drive_file_id)
  where drive_file_id is not null;

create table if not exists public.rz_drive_sync_state (
  release_id uuid primary key references public.releases(id) on delete cascade,
  root_folder_id text,
  last_synced_at timestamptz,
  sync_status text not null default 'idle',
  last_error text,
  default_audience text not null default 'team_only'
);
alter table public.rz_drive_sync_state enable row level security;
drop policy if exists rz_drive_sync_team on public.rz_drive_sync_state;
create policy rz_drive_sync_team on public.rz_drive_sync_state
  for select to authenticated
  using ((select public.is_team_member((select auth.uid()))));
grant select on public.rz_drive_sync_state to authenticated;

create table if not exists public.email_dry_run_log (
  id uuid primary key default gen_random_uuid(),
  recipient text not null,
  subject text,
  reason text,
  idempotency_key text,
  created_at timestamptz not null default now()
);
alter table public.email_dry_run_log enable row level security;
revoke all on public.email_dry_run_log from public, anon, authenticated;
grant select, insert on public.email_dry_run_log to service_role;

create table if not exists public.rz_reminder_keys (
  reminder_key text primary key,
  created_at timestamptz not null default now()
);
alter table public.rz_reminder_keys enable row level security;
revoke all on public.rz_reminder_keys from public, anon, authenticated;
grant select, insert on public.rz_reminder_keys to service_role;

-- Clients still see shared files only. Soft-deleted rows stay hidden.
drop policy if exists rz_files_read on public.rz_files;
create policy rz_files_read on public.rz_files for select to authenticated
using (
  (select public.rz_release_reader(release_id))
  and deleted_at is null
  and (
    audience in ('team_and_client', 'public')
    or (select public.is_team_member((select auth.uid())))
  )
);

-- Team saves a draft estimate. Square is not called.
create or replace function public.rz_save_estimate(
  p_release uuid,
  p_scope text,
  p_price_cents bigint,
  p_line_items jsonb,
  p_valid_until date,
  p_roadmap jsonb
) returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare v_id uuid;
begin
  if not public.is_team_member((select auth.uid())) then raise exception 'team only'; end if;
  insert into public.rz_proposals (release_id, scope, roadmap, price_cents, status, created_by, line_items, valid_until)
  values (
    p_release,
    left(coalesce(p_scope, ''), 4000),
    coalesce(p_roadmap, '[]'::jsonb),
    greatest(0, p_price_cents),
    'draft',
    (select auth.uid()),
    coalesce(p_line_items, '[]'::jsonb),
    p_valid_until
  )
  returning id into v_id;
  return v_id;
end $$;
revoke all on function public.rz_save_estimate(uuid, text, bigint, jsonb, date, jsonb) from public;
grant execute on function public.rz_save_estimate(uuid, text, bigint, jsonb, date, jsonb) to authenticated;

-- Sending shows the estimate to the client. No invoice row is written.
create or replace function public.rz_send_estimate(p_release uuid, p_estimate uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare v_owner uuid; v_id uuid;
begin
  if not public.is_team_member((select auth.uid())) then raise exception 'team only'; end if;
  update public.rz_proposals
    set status = 'superseded'
    where release_id = p_release and status in ('draft', 'sent', 'revision_requested') and id <> p_estimate;
  update public.rz_proposals
    set status = 'sent'
    where id = p_estimate and release_id = p_release and status in ('draft', 'revision_requested', 'sent')
    returning id into v_id;
  if v_id is null then raise exception 'estimate not found'; end if;
  update public.releases set client_status = 'proposal_sent' where id = p_release and kind = 'client' returning user_id into v_owner;
  perform public.rz_notify(v_owner, p_release, 'An estimate is ready to review.', 'estimate', '/workspace/' || p_release::text || '?tab=payments', 'client');
  return v_id;
end $$;
revoke all on function public.rz_send_estimate(uuid, uuid) from public;
grant execute on function public.rz_send_estimate(uuid, uuid) to authenticated;

-- Keep the old send path, but stop writing an invoice before approval.
create or replace function public.rz_send_proposal(p_release uuid, p_scope text, p_roadmap jsonb, p_price_cents bigint)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if not public.is_team_member((select auth.uid())) then raise exception 'team only'; end if;
  v_id := public.rz_save_estimate(p_release, p_scope, p_price_cents, '[]'::jsonb, null, p_roadmap);
  return public.rz_send_estimate(p_release, v_id);
end $$;

-- Client approves a sent estimate. The invoice is created later by the edge function.
create or replace function public.rz_approve_estimate(p_release uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare v_id uuid; v_until date; v_status text;
begin
  if (select auth.uid()) is null then raise exception 'not allowed'; end if;
  -- Only the project owner approves. A teammate previewing the room cannot accept for the client.
  if not exists (select 1 from public.releases where id = p_release and user_id = (select auth.uid())) then
    raise exception 'client only';
  end if;
  select id, valid_until, status into v_id, v_until, v_status
  from public.rz_proposals
  where release_id = p_release
  order by created_at desc
  limit 1;
  if v_id is null or v_status <> 'sent' then raise exception 'estimate not ready'; end if;
  if v_until is not null and v_until < current_date then
    update public.rz_proposals set status = 'expired' where id = v_id;
    raise exception 'estimate expired';
  end if;
  update public.rz_proposals
    set status = 'accepted', approved_at = now(), approved_by = (select auth.uid())
    where id = v_id;
  update public.releases set client_status = 'accepted' where id = p_release and kind = 'client';
  return v_id;
end $$;
revoke all on function public.rz_approve_estimate(uuid) from public;
grant execute on function public.rz_approve_estimate(uuid) to authenticated;

-- Keep accept as the same approval, so older buttons still work.
drop function if exists public.rz_accept_proposal(uuid);
create or replace function public.rz_accept_proposal(p_release uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.rz_approve_estimate(p_release);
end $$;
revoke all on function public.rz_accept_proposal(uuid) from public;
grant execute on function public.rz_accept_proposal(uuid) to authenticated;

create or replace function public.rz_request_estimate_changes(p_release uuid, p_note text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare v_id uuid; v_assignee uuid; v_title text;
begin
  if (select auth.uid()) is null or not public.rz_release_reader(p_release) then raise exception 'not allowed'; end if;
  update public.rz_proposals
    set status = 'revision_requested', revision_note = left(coalesce(p_note, ''), 2000)
    where release_id = p_release and status = 'sent'
    returning id into v_id;
  if v_id is null then raise exception 'estimate not ready'; end if;
  insert into public.rz_messages (release_id, author_id, body)
  values (p_release, (select auth.uid()), left(coalesce(nullif(btrim(p_note), ''), 'Please revise the estimate.'), 4000));
  select assigned_to, title into v_assignee, v_title from public.releases where id = p_release;
  if v_assignee is not null then
    perform public.rz_notify(v_assignee, p_release, coalesce(v_title, 'A project') || ': the client asked for estimate changes.', 'estimate', '#/projects/client/' || p_release::text, 'team');
  end if;
end $$;
revoke all on function public.rz_request_estimate_changes(uuid, text) from public;
grant execute on function public.rz_request_estimate_changes(uuid, text) to authenticated;

-- Team edits one roadmap phase and its deadline.
create or replace function public.rz_save_phase(
  p_release uuid,
  p_phase uuid,
  p_title text,
  p_due_on date,
  p_status text,
  p_position int
) returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare v_id uuid;
begin
  if not public.is_team_member((select auth.uid())) then raise exception 'team only'; end if;
  if p_phase is null then
    insert into public.rz_phases (release_id, position, title, due_on, status)
    values (p_release, coalesce(p_position, 1), left(coalesce(nullif(btrim(p_title), ''), 'Phase'), 160), p_due_on, coalesce(nullif(p_status, ''), 'upcoming'))
    returning id into v_id;
  else
    update public.rz_phases
      set title = left(coalesce(nullif(btrim(p_title), ''), title), 160),
          due_on = p_due_on,
          status = coalesce(nullif(p_status, ''), status),
          position = coalesce(p_position, position)
      where id = p_phase and release_id = p_release
      returning id into v_id;
  end if;
  return v_id;
end $$;
revoke all on function public.rz_save_phase(uuid, uuid, text, date, text, int) from public;
grant execute on function public.rz_save_phase(uuid, uuid, text, date, text, int) to authenticated;

-- Team marks a folder or file team-only or shared. Children of a team-only folder stay hidden.
create or replace function public.rz_set_file_audience(p_release uuid, p_file uuid, p_audience text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare v_drive text; v_folder boolean;
begin
  if not public.is_team_member((select auth.uid())) then raise exception 'team only'; end if;
  if p_audience not in ('team_only', 'team', 'team_and_client') then raise exception 'bad audience'; end if;
  update public.rz_files
    set audience = case when p_audience = 'team_and_client' then 'team_and_client' else 'team' end
    where id = p_file and release_id = p_release
    returning drive_file_id, is_folder into v_drive, v_folder;
  if v_folder and v_drive is not null then
    update public.rz_files
      set audience = case when p_audience = 'team_and_client' then 'team_and_client' else 'team' end
      where release_id = p_release
        and (drive_parent_id = v_drive or relative_path like (
          select coalesce(relative_path, '') || '/%' from public.rz_files where id = p_file
        ));
  end if;
end $$;
revoke all on function public.rz_set_file_audience(uuid, uuid, text) from public;
grant execute on function public.rz_set_file_audience(uuid, uuid, text) to authenticated;

create or replace function public.rz_set_project_email(p_release uuid, p_enabled boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_team_member((select auth.uid())) then raise exception 'team only'; end if;
  update public.releases set email_notifications_enabled = coalesce(p_enabled, false) where id = p_release;
end $$;
revoke all on function public.rz_set_project_email(uuid, boolean) from public;
grant execute on function public.rz_set_project_email(uuid, boolean) to authenticated;

-- In-app deadline reminders. Email stays in the cron function behind the kill switch.
create or replace function public.rz_deadline_reminders()
returns int
language plpgsql
security definer
set search_path = public
as $$
declare r record; n int := 0; k text;
begin
  for r in
    select p.release_id, p.title, p.due_on, rel.user_id, rel.assigned_to, rel.title as project
    from public.rz_phases p
    join public.releases rel on rel.id = p.release_id
    where p.due_on is not null
      and p.due_on between current_date and current_date + 2
      and p.status not in ('done', 'approved', 'completed')
      and rel.kind = 'client'
  loop
    k := 'phase-' || r.release_id::text || '-' || r.due_on::text || '-' || r.title;
    insert into public.rz_reminder_keys (reminder_key) values (k) on conflict do nothing;
    if found then -- FOUND is false when this reminder already went out.
      perform public.rz_notify(r.user_id, r.release_id, coalesce(r.project, 'Your project') || ': ' || r.title || ' is due soon.', 'deadline', '/workspace/' || r.release_id::text, 'client');
      if r.assigned_to is not null then
        perform public.rz_notify(r.assigned_to, r.release_id, coalesce(r.project, 'A project') || ': ' || r.title || ' is due soon.', 'deadline', '#/projects/client/' || r.release_id::text, 'team');
      end if;
      n := n + 1;
    end if;
  end loop;
  return n;
end $$;
revoke all on function public.rz_deadline_reminders() from public;
grant execute on function public.rz_deadline_reminders() to service_role;

-- One reminder runner: the edge function writes in-app notes and optional email.
-- The SQL job is not scheduled, so reminders cannot fire twice.
create or replace function public.rz_invoke_workspace_job(p_name text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare v_key text; v_url text;
begin
  begin
    select decrypted_secret into v_key from vault.decrypted_secrets where name = 'email_queue_service_role_key' limit 1;
  exception when others then
    v_key := null;
  end;
  v_url := rtrim(coalesce(current_setting('app.settings.supabase_url', true), ''), '/');
  if v_url = '' then
    v_url := 'https://hdlpvcsxyxirywjkhsui.supabase.co';
  end if;
  if v_key is null or v_key = '' then
    return;
  end if;
  perform net.http_post(
    url := v_url || '/functions/v1/' || p_name,
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || v_key),
    body := '{}'::jsonb
  );
exception when others then
  null;
end $$;
revoke all on function public.rz_invoke_workspace_job(text) from public;
grant execute on function public.rz_invoke_workspace_job(text) to service_role;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname in ('rz-deadline-reminders', 'rz-drive-sync');
    -- Drive sync every 10 minutes. Reminders stay on deadline-reminder-cron only.
    perform cron.schedule('rz-drive-sync', '*/10 * * * *', 'select public.rz_invoke_workspace_job(''google-drive-sync'')');
    perform cron.schedule('rz-deadline-reminders', '0 13 * * *', 'select public.rz_invoke_workspace_job(''deadline-reminder-cron'')');
  end if;
exception when others then
  null;
end $$;

-- Readers of a project can mark the other person's messages read.
create or replace function public.rz_mark_messages_read(p_release uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.rz_release_reader(p_release) then
    raise exception 'not allowed';
  end if;
  update public.rz_messages
    set read_at = now()
    where release_id = p_release
      and author_id <> (select auth.uid())
      and read_at is null;
end $$;
revoke all on function public.rz_mark_messages_read(uuid) from public;
grant execute on function public.rz_mark_messages_read(uuid) to authenticated;

-- Chat and board files live under the project folder. Readers may open those paths.
drop policy if exists rz_workspace_media_read on storage.objects;
create policy rz_workspace_media_read on storage.objects for select to authenticated
using (
  bucket_id = 'rz-files'
  and (select public.rz_release_reader((storage.foldername(name))[1]::uuid))
  and (
    name like ((storage.foldername(name))[1] || '/chat-%')
    or name like ((storage.foldername(name))[1] || '/board-%')
  )
);
