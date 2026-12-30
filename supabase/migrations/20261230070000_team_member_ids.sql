-- Team members can list teammate ids without reading other people's roles.
-- Returns only user ids. Callers must themselves be team members.
-- Idempotent. Safe to apply by hand. Does not send mail. Does not change production by itself.
-- Numbered after private profile 0070.

create or replace function public.team_member_ids()
returns table (user_id uuid)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if (select auth.uid()) is null then
    raise exception 'sign in required';
  end if;
  -- Marketing is a team role in the portal. Community and client accounts are not.
  if not exists (
    select 1
    from public.user_roles ur
    where ur.user_id = (select auth.uid())
      and ur.role in ('admin', 'employee', 'marketing')
  ) then
    raise exception 'team only';
  end if;
  return query
    select distinct ur.user_id
    from public.user_roles ur
    where ur.role in ('admin', 'employee', 'marketing');
end;
$$;

revoke all on function public.team_member_ids() from public, anon;
grant execute on function public.team_member_ids() to authenticated;
