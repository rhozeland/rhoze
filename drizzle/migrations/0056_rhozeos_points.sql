-- RhozeOS reads and spends points through signed edge functions. The browser cannot call these.
-- 1 point is 1 cent of pledge credit, and a pledge can take at most half its cents in points.

create or replace function public.rz_points_balance(p_user_id uuid)
returns bigint
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(sum(amount), 0)::bigint
  from public.user_rewards_ledger
  where user_id = p_user_id;
$$;

revoke all on function public.rz_points_balance(uuid) from public, anon, authenticated;
grant execute on function public.rz_points_balance(uuid) to service_role;

create or replace function public.rz_auth_user_by_email(p_email text)
returns uuid
language sql
stable
security definer
set search_path = public, auth
as $$
  select id from auth.users where lower(email) = lower(trim(p_email)) limit 1;
$$;

revoke all on function public.rz_auth_user_by_email(text) from public, anon, authenticated;
grant execute on function public.rz_auth_user_by_email(text) to service_role;

create table if not exists public.rz_point_redemptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  email text not null,
  points bigint not null check (points > 0),
  pledge_id text not null,
  idempotency_key text not null,
  pledge_cents bigint not null check (pledge_cents > 0),
  created_at timestamptz not null default now(),
  unique (idempotency_key),
  unique (user_id, pledge_id)
);

alter table public.rz_point_redemptions enable row level security;
revoke all on public.rz_point_redemptions from public, anon, authenticated;
grant all on public.rz_point_redemptions to service_role;

create or replace function public.rz_pledge_ref(p_key text)
returns uuid
language sql
immutable
as $$
  select (
    substr(md5('rhoze-pledge:' || p_key), 1, 8) || '-' ||
    substr(md5('rhoze-pledge:' || p_key), 9, 4) || '-' ||
    substr(md5('rhoze-pledge:' || p_key), 13, 4) || '-' ||
    substr(md5('rhoze-pledge:' || p_key), 17, 4) || '-' ||
    substr(md5('rhoze-pledge:' || p_key), 21, 12)
  )::uuid;
$$;

create or replace function public.rz_redeem_points(
  p_user_id uuid,
  p_email text,
  p_points bigint,
  p_pledge_id text,
  p_key text,
  p_pledge_cents bigint
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  bal bigint;
  ref uuid;
  prior public.rz_point_redemptions%rowtype;
begin
  if p_points is null or p_points < 1 or p_points > 1000000 then
    return jsonb_build_object('ok', false, 'error', 'bad_points');
  end if;
  if p_pledge_cents is null or p_pledge_cents < 1 then
    return jsonb_build_object('ok', false, 'error', 'pledge_cents_required');
  end if;
  -- One point covers one cent. Points cannot cover more than half the pledge.
  if p_points > p_pledge_cents / 2 then
    return jsonb_build_object('ok', false, 'error', 'over_half', 'max_points', p_pledge_cents / 2);
  end if;
  if p_key is null or length(trim(p_key)) < 8 or length(p_key) > 160 then
    return jsonb_build_object('ok', false, 'error', 'bad_key');
  end if;
  if p_pledge_id is null or length(trim(p_pledge_id)) < 1 or length(p_pledge_id) > 160 then
    return jsonb_build_object('ok', false, 'error', 'bad_pledge');
  end if;

  perform pg_advisory_xact_lock(hashtext(p_user_id::text), hashtext(p_key));

  select * into prior from public.rz_point_redemptions where idempotency_key = p_key;
  if found then
    select public.rz_points_balance(prior.user_id) into bal;
    return jsonb_build_object('ok', true, 'idempotent', true, 'debited', prior.points, 'points_balance', bal, 'credit_cents', prior.points, 'pledge_id', prior.pledge_id);
  end if;

  select * into prior from public.rz_point_redemptions where user_id = p_user_id and pledge_id = p_pledge_id;
  if found then
    return jsonb_build_object('ok', false, 'error', 'already_redeemed', 'pledge_id', p_pledge_id);
  end if;

  select public.rz_points_balance(p_user_id) into bal;
  if bal < p_points then
    return jsonb_build_object('ok', false, 'error', 'insufficient_points', 'points_balance', bal);
  end if;

  ref := public.rz_pledge_ref(p_key);
  insert into public.user_rewards_ledger (user_id, kind, amount, ref_id, reason)
  values (p_user_id, 'pledge_debit', -p_points, ref, 'RhozeOS pledge');
  insert into public.rz_point_redemptions (user_id, email, points, pledge_id, idempotency_key, pledge_cents)
  values (p_user_id, lower(trim(p_email)), p_points, p_pledge_id, p_key, p_pledge_cents);

  return jsonb_build_object('ok', true, 'idempotent', false, 'debited', p_points, 'points_balance', bal - p_points, 'credit_cents', p_points, 'pledge_id', p_pledge_id);
end;
$$;

revoke all on function public.rz_redeem_points(uuid, text, bigint, text, text, bigint) from public, anon, authenticated;
grant execute on function public.rz_redeem_points(uuid, text, bigint, text, text, bigint) to service_role;
