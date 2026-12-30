-- Close a Rhoze handoff after the app publishes the pitch.
-- Numbered 0076. 0073 is client workspace Phase 1, 0074 is staff completion, and 0077 is reserved. Safe to re-run. Does not delete rows.

alter table public.rz_handoffs add column if not exists pitch_id text;

create unique index if not exists rz_handoffs_pitch_id_uidx
  on public.rz_handoffs (pitch_id)
  where pitch_id is not null;

-- Service role already writes these tables. Keep client writes closed.
grant all on public.rz_handoffs to service_role;
grant all on public.rhozeos_links to service_role;
