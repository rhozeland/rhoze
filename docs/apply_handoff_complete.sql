-- Rhoze handoff complete apply file. Run this once in the SQL editor after 0072 and 0073.
-- Matches drizzle 0074_handoff_complete.sql / supabase 20270102000000_handoff_complete.sql.
-- Safe to re-run. Does not delete rows.

alter table public.rz_handoffs add column if not exists pitch_id text;

create unique index if not exists rz_handoffs_pitch_id_uidx
  on public.rz_handoffs (pitch_id)
  where pitch_id is not null;

grant all on public.rz_handoffs to service_role;
grant all on public.rhozeos_links to service_role;
