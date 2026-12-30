-- Workspace follow-up apply file. Run this once in the Lovable SQL editor.
-- Order: after docs/apply_client_workspace_phase1.sql and after drizzle 0074.
-- Drizzle 0075 and 0076 are reserved for PR #91. This file is drizzle 0077.
-- Matching drizzle file: drizzle/migrations/0077_workspace_cron_and_file_kinds.sql
-- Matching supabase file: supabase/migrations/20261231030000_workspace_cron_and_file_kinds.sql
-- Does not send email, create Square invoices, or store the cron secret value.

-- Drive sync writes kind folder and drive. The old check rejected those rows.
alter table public.rz_files drop constraint if exists rz_files_kind_check;
alter table public.rz_files add constraint rz_files_kind_check
  check (kind in ('reference', 'deliverable', 'board', 'update', 'contract', 'folder', 'drive'));

-- Cron calls the edge functions with x-cron-secret. The value lives in vault, not in this file.
create or replace function public.rz_invoke_workspace_job(p_name text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare v_secret text; v_url text;
begin
  begin
    select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'workspace_cron_secret' limit 1;
  exception when others then
    v_secret := null;
  end;
  v_url := rtrim(coalesce(current_setting('app.settings.supabase_url', true), ''), '/');
  if v_url = '' then
    v_url := 'https://hdlpvcsxyxirywjkhsui.supabase.co';
  end if;
  if v_secret is null or btrim(v_secret) = '' then
    return;
  end if;
  perform net.http_post(
    url := v_url || '/functions/v1/' || p_name,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', v_secret),
    body := '{}'::jsonb
  );
exception when others then
  null;
end $$;
revoke all on function public.rz_invoke_workspace_job(text) from public;
grant execute on function public.rz_invoke_workspace_job(text) to service_role;

-- Store the same value you set as the edge secret WORKSPACE_CRON_SECRET.
-- Replace the placeholder in the SQL editor. Do not commit the real value.
-- select vault.create_secret('paste-the-same-value-as-WORKSPACE_CRON_SECRET', 'workspace_cron_secret');
-- If the name already exists, update that vault secret instead of creating a second one.

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname in ('rz-deadline-reminders', 'rz-drive-sync');
    perform cron.schedule('rz-drive-sync', '*/10 * * * *', 'select public.rz_invoke_workspace_job(''google-drive-sync'')');
    perform cron.schedule('rz-deadline-reminders', '0 13 * * *', 'select public.rz_invoke_workspace_job(''deadline-reminder-cron'')');
  end if;
exception when others then
  null;
end $$;
