-- Workspace cron vault check. Run this once in the Lovable SQL editor.
-- Order: after docs/apply_workspace_cron_and_file_kinds.sql and after drizzle 0077.
-- Matching drizzle file: drizzle/migrations/0078_workspace_cron_vault_check.sql
-- Matching supabase file: supabase/migrations/20261231040000_workspace_cron_vault_check.sql
-- Does not store or return the secret value. The vault name stays workspace_cron_secret.

create or replace function public.rz_check_cron_secret(candidate text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_secret text;
  v_got text;
  v_want text;
  v_got_bytes bytea;
  v_want_bytes bytea;
  v_len int;
  v_diff int := 0;
  v_i int;
begin
  -- A blank candidate never matches, even if vault is also empty.
  v_got := btrim(coalesce(candidate, ''));
  if v_got = '' then
    return false;
  end if;

  begin
    select decrypted_secret into v_secret
    from vault.decrypted_secrets
    where name = 'workspace_cron_secret'
    limit 1;
  exception when others then
    return false;
  end;

  v_want := btrim(coalesce(v_secret, ''));
  if v_want = '' then
    return false;
  end if;

  -- Walk every byte of the longer value so a wrong guess cannot finish early.
  v_got_bytes := convert_to(v_got, 'UTF8');
  v_want_bytes := convert_to(v_want, 'UTF8');
  v_len := greatest(octet_length(v_got_bytes), octet_length(v_want_bytes));
  v_diff := octet_length(v_got_bytes) # octet_length(v_want_bytes);
  for v_i in 0 .. v_len - 1 loop
    -- A missing byte counts as 0 so a shorter guess still walks the full secret.
    v_diff := v_diff | (
      (case when v_i < octet_length(v_got_bytes) then get_byte(v_got_bytes, v_i) else 0 end)
      # (case when v_i < octet_length(v_want_bytes) then get_byte(v_want_bytes, v_i) else 0 end)
    );
  end loop;
  return v_diff = 0;
end $$;

-- Only the service role may ask. Visitors and signed-in users cannot probe the vault.
revoke all on function public.rz_check_cron_secret(text) from public, anon, authenticated;
grant execute on function public.rz_check_cron_secret(text) to service_role;
