-- Readers of a project can mark the other person's messages read.
-- Safe to re-run. Does not send email.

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
