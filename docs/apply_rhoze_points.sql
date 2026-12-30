-- Rhoze points apply file. Run this once in the Lovable SQL editor.
-- Order: after payroll 0070, team member ids 0071, client workspace Phase 1 0073, and staff completion 0074.
-- Does not delete ledger rows, wallet rows, or community history. Does not award pending items.
-- Safe to re-run.

-- One rewards system: Rhoze points in user_rewards_ledger.
-- No cash value, no withdrawals, no spend-to-earn. History stays.
-- Numbered 0075. 0073 is client workspace Phase 1 and 0074 is staff completion on main. Safe to re-run. Does not delete rows.

-- Spending money no longer earns points. Past project_payment rows stay visible.
create or replace function public.rz_award_project_payment()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  -- Payment used to mint points. That path is closed. The trigger stays so old deploys do not fail.
  return new;
end $$;

drop trigger if exists trg_rz_award_project_payment on public.release_payments;
create trigger trg_rz_award_project_payment after insert on public.release_payments
  for each row execute function public.rz_award_project_payment();

-- Project invoices used to credit rhoze_balances from earn_per_dollar. Stop that credit.
create or replace function public._rhoze_on_payment()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  -- Keep the trigger body empty so paid invoices still save. Old rhoze_balances rows stay as history.
  return new;
end $$;

-- Live setting was 10,000. Zero means spend does not earn.
update public.rhoze_settings
   set earn_per_dollar = 0,
       bonus_first_project = 0,
       updated_at = now()
 where id = 1;

-- Map a text reference onto the uuid key user_rewards_ledger already uses.
create or replace function public.rz_points_ref_id(p_ref text)
returns uuid language plpgsql immutable set search_path = public as $$
begin
  if p_ref ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return p_ref::uuid;
  end if;
  -- Non-uuid refs (deposit suffixes) still get a stable id so repeats cannot farm points.
  return md5(coalesce(p_ref, ''))::uuid;
end $$;

-- Copy leftover workspace points into the one ledger. Do not delete rz_points_ledger.
do $$
begin
  if to_regclass('public.rz_points_ledger') is not null then
    insert into public.user_rewards_ledger (user_id, kind, amount, ref_id, reason, created_at)
    select p.user_id, p.kind, p.points, public.rz_points_ref_id(p.reference), p.kind, p.created_at
      from public.rz_points_ledger p
     where p.user_id is not null
       and p.points <> 0
    on conflict (user_id, kind, ref_id) do nothing;
  end if;
end $$;

-- Only the server or an admin may award. Clients cannot execute this function.
create or replace function public.rz_award_points(p_user uuid, p_kind text, p_ref text, p_points int)
returns void language plpgsql security definer set search_path = public as $$
begin
  -- Clients cannot execute this function. Other owner-checked definers may still call it.
  if p_user is null or p_points is null or p_points = 0 then return; end if;
  -- Paying, redeeming, or sending points is not participation.
  if p_kind in ('pay_on_time', 'redeem', 'project_payment', 'send_request') then return; end if;
  insert into public.user_rewards_ledger (user_id, kind, amount, ref_id, reason)
  values (p_user, left(p_kind, 40), p_points, public.rz_points_ref_id(p_ref), left(p_kind, 80))
  on conflict (user_id, kind, ref_id) do nothing;
end $$;

revoke all on function public.rz_award_points(uuid, text, text, int) from public, anon, authenticated;
grant execute on function public.rz_award_points(uuid, text, text, int) to service_role;

-- Admins award through this checked door. The inner insert uses the same ledger.
create or replace function public.admin_award_rhoze_points(p_user uuid, p_kind text, p_ref text, p_points int)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.has_role(auth.uid(), 'admin') then
    raise exception 'Admin only';
  end if;
  perform public.rz_award_points(p_user, p_kind, p_ref, p_points);
end $$;

revoke all on function public.admin_award_rhoze_points(uuid, text, text, int) from public, anon;
grant execute on function public.admin_award_rhoze_points(uuid, text, text, int) to authenticated, service_role;

-- Completing a project is participation. Keep that award. Payment no longer awards.
create or replace function public.rz_on_deposit_paid(p_release uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_owner uuid;
begin
  update public.releases set client_status = 'in_production' where id = p_release and kind = 'client' returning user_id into v_owner;
  -- Payment starts the work. It does not add Rhoze points.
  perform public.rz_notify(v_owner, p_release, 'Your payment is in. The project is in production.', 'payment', '/workspace/' || p_release::text, 'client');
end $$;

revoke all on function public.rz_on_deposit_paid(uuid) from public, anon, authenticated;
grant execute on function public.rz_on_deposit_paid(uuid) to service_role;

-- Points cannot leave the ledger as cash, tokens, or wallet sends.
create or replace function public.request_rhoze_send(p_amount bigint, p_wallet text)
returns uuid language plpgsql security definer set search_path = public as $$
begin
  raise exception 'Rhoze points have no cash value and cannot be sent to a wallet';
end $$;

revoke all on function public.request_rhoze_send(bigint, text) from public, anon, authenticated;

create or replace function public.admin_decide_rhoze_send(p_id uuid, p_approve boolean, p_tx text, p_note text)
returns void language plpgsql security definer set search_path = public as $$
declare r public.rhoze_send_requests;
begin
  if not public.has_role(auth.uid(), 'admin') then raise exception 'not allowed'; end if;
  select * into r from public.rhoze_send_requests where id = p_id for update;
  if r.id is null or r.status <> 'pending' then raise exception 'not pending'; end if;
  -- Approving would send tokens. Only reject, and put the held points back.
  if p_approve then
    raise exception 'Rhoze points cannot be withdrawn or sent';
  end if;
  update public.rhoze_send_requests set status = 'rejected', note = left(p_note, 300), decided_at = now() where id = p_id;
  insert into public.user_rewards_ledger(user_id, kind, amount, ref_id, reason)
  values (r.user_id, 'send_refund', r.amount, r.id, 'Send request closed. Points returned')
  on conflict (user_id, kind, ref_id) do nothing;
end $$;

revoke all on function public.admin_decide_rhoze_send(uuid, boolean, text, text) from public, anon;
grant execute on function public.admin_decide_rhoze_send(uuid, boolean, text, text) to authenticated, service_role;

-- Old project balances stay readable as history. New awards, redemptions, and airdrops stop.
create or replace function public.rhoze_award(
  _project_id uuid,
  _amount bigint,
  _kind public.rhoze_kind,
  _reason text default null,
  _related_payment_id uuid default null
) returns bigint language plpgsql security definer set search_path = public as $$
begin
  raise exception 'Project reward balances are retired. Use Rhoze points on the member ledger.';
end $$;

create or replace function public.rhoze_redeem_for_credits(_project_id uuid, _credits integer)
returns bigint language plpgsql security definer set search_path = public as $$
begin
  raise exception 'Project reward balances cannot be converted.';
end $$;

create or replace function public.rhoze_queue_airdrop(_project_id uuid, _amount bigint, _notes text default null)
returns uuid language plpgsql security definer set search_path = public as $$
begin
  raise exception 'Rhoze points cannot be withdrawn or airdropped.';
end $$;

revoke all on function public.rhoze_award(uuid, bigint, public.rhoze_kind, text, uuid) from public, anon, authenticated;
revoke all on function public.rhoze_redeem_for_credits(uuid, integer) from public, anon, authenticated;
revoke all on function public.rhoze_queue_airdrop(uuid, bigint, text) from public, anon, authenticated;

-- Call credits still spend Rhoze points. That is a perk, not cash.
create or replace function public.my_call_credits()
returns table(balance_credits bigint, call_cost integer, rhoze_per_credit integer)
language sql stable security definer set search_path = public as $$
  select (coalesce((select sum(amount) from user_rewards_ledger where user_id = auth.uid()), 0)
          / greatest((select credit_cost_rhoze from rhoze_settings where id = 1), 1))::bigint,
         1, (select credit_cost_rhoze from rhoze_settings where id = 1)
  where auth.uid() is not null;
$$;

-- Past payment rows still count in XP. New kinds from participation also count.
create or replace function public.my_contribution_stats()
returns jsonb language sql stable security definer set search_path = public as $$
select case when auth.uid() is null then null else jsonb_build_object(
  'all_time', coalesce(sum(greatest(amount, 0)), 0),
  'weekly', coalesce(sum(greatest(amount, 0)) filter (where created_at >= (date_trunc('week', now() at time zone 'America/Toronto') at time zone 'America/Toronto')), 0),
  'contributions', count(*),
  'weekly_contributions', count(*) filter (where created_at >= (date_trunc('week', now() at time zone 'America/Toronto') at time zone 'America/Toronto')))
end from public.user_rewards_ledger
 where user_id = auth.uid()
   and kind in ('release_published', 'project_like', 'role_application', 'project_payment', 'complete_project', 'community_submission');
$$;

create or replace function public.creator_progress(p_user_id uuid default auth.uid())
returns jsonb language sql stable security definer set search_path = public as $$
select case when p_user_id = auth.uid() or exists(select 1 from public.creator_directory c where c.user_id = p_user_id and c.is_public and c.approved) then (
  select jsonb_build_object(
    'xp', coalesce(sum(case when kind in ('release_published', 'project_like', 'role_application', 'project_payment', 'complete_project', 'community_submission') then greatest(amount, 0) else 0 end), 0),
    'contributions', count(*) filter (where kind in ('release_published', 'project_like', 'role_application', 'project_payment', 'complete_project', 'community_submission')),
    'projects', count(*) filter (where kind = 'release_published'),
    'likes', count(*) filter (where kind = 'project_like'),
    'applications', count(*) filter (where kind = 'role_application'),
    'payments', count(*) filter (where kind = 'project_payment')
  ) from public.user_rewards_ledger where user_id = p_user_id
) else null end;
$$;

create or replace function public.creator_standings()
returns table(slug text, display_name text, photo_url text, xp bigint, contributions bigint, rank_position bigint)
language sql stable security definer set search_path = public as $$
with earned as (
  select user_id, sum(greatest(amount, 0))::bigint as xp, count(*)::bigint as contributions
    from public.user_rewards_ledger
   where kind in ('release_published', 'project_like', 'role_application', 'project_payment', 'complete_project', 'community_submission')
   group by user_id
), people as (
  select distinct on (c.user_id) c.slug, c.display_name, c.photo_url, coalesce(e.xp, 0)::bigint as xp, coalesce(e.contributions, 0)::bigint as contributions
    from public.creator_directory c
    left join earned e on e.user_id = c.user_id
   where c.is_public and c.approved and c.user_id is not null
   order by c.user_id, c.created_at
)
select slug, display_name, photo_url, xp, contributions, dense_rank() over (order by xp desc)
  from people order by xp desc, slug limit 100;
$$;

-- Manual approve still needs a reviewer. It now writes the one points ledger too.
create or replace function public.community_submission_approve(_submission_id uuid, _points integer, _notes text default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  _s public.community_submissions%rowtype;
  _cat text;
begin
  if not public.can_edit_community(auth.uid()) then raise exception 'Not authorized'; end if;
  if _points is null or _points < 0 then raise exception 'Points must be >= 0'; end if;
  select * into _s from public.community_submissions where id = _submission_id for update;
  if _s.id is null then raise exception 'Submission not found'; end if;
  if _s.status <> 'pending' then raise exception 'Submission is not pending'; end if;

  update public.community_submissions
    set status = 'approved', awarded_points = _points,
        reviewer_notes = coalesce(_notes, reviewer_notes),
        reviewed_by = auth.uid(), reviewed_at = now()
  where id = _submission_id;

  _cat := _s.category::text;

  if exists (select 1 from public.community_leaderboard where username = _s.handle) then
    update public.community_leaderboard
      set points = coalesce(points, 0) + _points,
          weekly_points = coalesce(weekly_points, 0) + _points,
          raids = coalesce(raids, 0) + case when _cat = 'raid' then 1 else 0 end,
          memes = coalesce(memes, 0) + case when _cat = 'meme' then 1 else 0 end,
          edu_threads = coalesce(edu_threads, 0) + case when _cat = 'thread' then 1 else 0 end,
          videos = coalesce(videos, 0) + case when _cat = 'video' then 1 else 0 end,
          last_updated = current_date
    where username = _s.handle;
  else
    insert into public.community_leaderboard (username, points, weekly_points, raids, memes, edu_threads, videos, last_updated, published_at)
    values (_s.handle, _points, _points,
      case when _cat = 'raid' then 1 else 0 end,
      case when _cat = 'meme' then 1 else 0 end,
      case when _cat = 'thread' then 1 else 0 end,
      case when _cat = 'video' then 1 else 0 end,
      current_date, now());
  end if;

  -- Account-backed rows also land on the member ledger. Handle-only rows stay on the community board.
  if _s.user_id is not null and _points > 0 then
    insert into public.user_rewards_ledger (user_id, kind, amount, ref_id, reason)
    values (_s.user_id, 'community_submission', _points, _s.id, 'Approved community submission')
    on conflict (user_id, kind, ref_id) do nothing;
  end if;
end $$;

-- Pending submissions stay pending until an admin acts. This clears them with no award.
create or replace function public.admin_clear_pending_community_submissions(_notes text default 'Cleared with no award')
returns integer language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  if not public.has_role(auth.uid(), 'admin') and not public.can_edit_community(auth.uid()) then
    raise exception 'Admin only';
  end if;
  update public.community_submissions
     set status = 'rejected',
         awarded_points = 0,
         reviewer_notes = coalesce(_notes, reviewer_notes),
         reviewed_by = auth.uid(),
         reviewed_at = now()
   where status = 'pending';
  get diagnostics n = row_count;
  return n;
end $$;

revoke all on function public.admin_clear_pending_community_submissions(text) from public, anon;
grant execute on function public.admin_clear_pending_community_submissions(text) to authenticated, service_role;

-- Pending wallet sends are closed and points go back. Nothing is transferred.
create or replace function public.admin_reject_pending_rhoze_sends(_note text default 'Closed. Rhoze points cannot be sent')
returns integer language plpgsql security definer set search_path = public as $$
declare r public.rhoze_send_requests; n integer := 0;
begin
  if not public.has_role(auth.uid(), 'admin') then raise exception 'Admin only'; end if;
  for r in select * from public.rhoze_send_requests where status = 'pending' for update loop
    update public.rhoze_send_requests
       set status = 'rejected', note = left(_note, 300), decided_at = now()
     where id = r.id;
    insert into public.user_rewards_ledger(user_id, kind, amount, ref_id, reason)
    values (r.user_id, 'send_refund', r.amount, r.id, 'Send request closed. Points returned')
    on conflict (user_id, kind, ref_id) do nothing;
    n := n + 1;
  end loop;
  return n;
end $$;

revoke all on function public.admin_reject_pending_rhoze_sends(text) from public, anon;
grant execute on function public.admin_reject_pending_rhoze_sends(text) to authenticated, service_role;

create or replace function public.admin_pending_reward_counts()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.has_role(auth.uid(), 'admin') and not public.can_edit_community(auth.uid()) then
    raise exception 'Admin only';
  end if;
  return jsonb_build_object(
    'pending_community_submissions', (select count(*) from public.community_submissions where status = 'pending'),
    'pending_send_requests', (select count(*) from public.rhoze_send_requests where status = 'pending')
  );
end $$;

revoke all on function public.admin_pending_reward_counts() from public, anon;
grant execute on function public.admin_pending_reward_counts() to authenticated, service_role;

-- Stop new site-made wallets. Existing empty custodial rows stay.
create or replace function public.guard_custodial_wallet()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' and new.is_custodial then
    raise exception 'Custodial wallets are retired';
  end if;
  if tg_op = 'UPDATE' and new.is_custodial and (old.is_custodial is distinct from true or new.secret_encrypted is distinct from old.secret_encrypted) then
    raise exception 'Custodial wallets are retired';
  end if;
  return new;
end $$;

drop trigger if exists trg_guard_custodial_wallet on public.user_wallets;
create trigger trg_guard_custodial_wallet
  before insert or update on public.user_wallets
  for each row execute function public.guard_custodial_wallet();

-- Table-level SELECT let owners read secret_encrypted. Limit clients to public columns.
revoke all on table public.user_wallets from anon, authenticated;
grant select (user_id, pubkey, is_custodial, created_at, updated_at) on public.user_wallets to authenticated;
grant all on table public.user_wallets to service_role;

revoke all on table public.user_wallet_pubkeys from anon;
grant select on public.user_wallet_pubkeys to authenticated;

-- After this SQL, deploy edge functions:
--   handoff-create
--   wallet-provision
-- Optional later, as an admin, to clear queues with no award:
--   select public.admin_pending_reward_counts();
--   select public.admin_clear_pending_community_submissions();
--   select public.admin_reject_pending_rhoze_sends();
