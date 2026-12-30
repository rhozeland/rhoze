-- Workspace follow-up. Drive sync may store folder and drive rows.
-- Cron jobs send x-cron-secret from vault instead of a service-role JWT.
-- Safe to re-run. Does not store the secret value.

alter table public.rz_files drop constraint if exists rz_files_kind_check;
alter table public.rz_files add constraint rz_files_kind_check
  check (kind in ('reference', 'deliverable', 'board', 'update', 'contract', 'folder', 'drive'));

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
  -- A missing or blank vault secret must not call the function.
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
