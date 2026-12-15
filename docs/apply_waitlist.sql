-- Run this in the Lovable SQL editor if the waitlist table is not there yet.
-- Same statements as the end of supabase/migrations/20261215170000_designlab_client_projects.sql.
-- Visitors can insert a row. The public site cannot read the list.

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
