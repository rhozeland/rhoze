-- Company finance books for the team portal.
-- Admin role alone is not enough: every row is gated by finance_access.
-- Additive and safe to re-run. Does not insert real figures or user ids.

-- Who may open the books. The generic admin role is intentionally absent.
create table if not exists public.finance_access (
  user_id uuid primary key references auth.users(id) on delete cascade,
  access_role text not null check (access_role in ('owner', 'editor')),
  granted_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

-- One snapshot of cash, HST set-aside, and CRA balances.
create table if not exists public.finance_books (
  id boolean primary key default true check (id),
  cash_on_hand_cents bigint not null default 0,
  hst_set_aside_cents bigint not null default 0,
  -- Positive means the company owes CRA. Negative means a credit.
  cra_corporate_balance_cents bigint not null default 0,
  cra_payroll_balance_cents bigint not null default 0,
  last_source text not null default 'manual',
  last_updated_at timestamptz not null default now(),
  last_updated_by uuid references auth.users(id) on delete set null
);

-- Monthly QuickBooks totals and later day-to-day entries share this table.
create table if not exists public.finance_entries (
  id uuid primary key default gen_random_uuid(),
  entry_kind text not null check (entry_kind in ('monthly', 'transaction')),
  period_month text check (period_month is null or period_month ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  entry_date date,
  direction text not null check (direction in ('in', 'out')),
  category text not null,
  amount_cents bigint not null check (amount_cents >= 0),
  counterparty text,
  memo text,
  source text not null default 'manual',
  source_key text unique,
  import_id uuid,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint finance_entries_monthly_chk check (
    entry_kind <> 'monthly' or period_month is not null
  ),
  constraint finance_entries_txn_chk check (
    entry_kind <> 'transaction' or entry_date is not null
  )
);

-- Open invoices that did not come from project_payments.
create table if not exists public.finance_receivables (
  id uuid primary key default gen_random_uuid(),
  counterparty text not null,
  label text not null,
  amount_cents bigint not null check (amount_cents >= 0),
  due_date date,
  status text not null default 'open' check (status in ('open', 'paid')),
  source text not null default 'manual',
  source_key text unique,
  import_id uuid,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Recurring subscriptions and bills, plus one-off upcoming payments.
create table if not exists public.finance_bills (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  amount_cents bigint not null check (amount_cents >= 0),
  cadence text not null default 'monthly' check (cadence in ('weekly', 'monthly', 'yearly', 'once')),
  next_due_date date,
  category text,
  active boolean not null default true,
  source text not null default 'manual',
  source_key text unique,
  import_id uuid,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Where a file came from, so the dashboard can show last import.
create table if not exists public.finance_imports (
  id uuid primary key default gen_random_uuid(),
  filename text not null,
  format text not null check (format in ('csv', 'json')),
  source_label text not null default 'import',
  row_count integer not null default 0,
  imported_by uuid references auth.users(id) on delete set null,
  imported_at timestamptz not null default now()
);

create index if not exists finance_entries_month_idx on public.finance_entries (period_month);
create index if not exists finance_entries_date_idx on public.finance_entries (entry_date);
create index if not exists finance_receivables_status_idx on public.finance_receivables (status, due_date);
create index if not exists finance_bills_due_idx on public.finance_bills (active, next_due_date);

insert into public.finance_books (id) values (true) on conflict (id) do nothing;

-- Lookup used by RLS. Security definer so the policy can read finance_access
-- without a recursive policy on that table. Always keyed by the caller.
create or replace function public.has_finance_access(_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.finance_access where user_id = _user_id
  );
$$;

create or replace function public.is_finance_owner(_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.finance_access
    where user_id = _user_id and access_role = 'owner'
  );
$$;

revoke all on function public.has_finance_access(uuid) from public, anon;
revoke all on function public.is_finance_owner(uuid) from public, anon;
grant execute on function public.has_finance_access(uuid) to authenticated;
grant execute on function public.is_finance_owner(uuid) to authenticated;

-- First owner: an admin claims the empty allowlist once. Later grants go through finance_grant_access.
create or replace function public.finance_claim_owner()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    raise exception 'sign in required';
  end if;
  if not public.has_role(v_uid, 'admin'::public.app_role) then
    raise exception 'admin only';
  end if;
  if exists (select 1 from public.finance_access where access_role = 'owner') then
    raise exception 'finance owner already assigned';
  end if;
  insert into public.finance_access (user_id, access_role, granted_by)
  values (v_uid, 'owner', v_uid)
  on conflict (user_id) do update set access_role = 'owner', granted_by = v_uid;
end;
$$;

-- Database owner can assign the first finance owner by auth user id, without putting that id in git.
create or replace function public.finance_assign_first_owner(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_user_id is null then
    raise exception 'user id required';
  end if;
  if exists (select 1 from public.finance_access where access_role = 'owner') then
    raise exception 'finance owner already assigned';
  end if;
  if not public.is_team_member(p_user_id) then
    raise exception 'finance owner must be a team member';
  end if;
  insert into public.finance_access (user_id, access_role, granted_by)
  values (p_user_id, 'owner', p_user_id)
  on conflict (user_id) do update set access_role = 'owner';
end;
$$;

create or replace function public.finance_grant_access(p_user_id uuid, p_role text default 'editor')
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null or not public.is_finance_owner(v_uid) then
    raise exception 'finance owner only';
  end if;
  if p_role not in ('owner', 'editor') then
    raise exception 'role must be owner or editor';
  end if;
  if not public.is_team_member(p_user_id) then
    raise exception 'finance access is limited to team members';
  end if;
  insert into public.finance_access (user_id, access_role, granted_by)
  values (p_user_id, p_role, v_uid)
  on conflict (user_id) do update set access_role = excluded.access_role, granted_by = v_uid;
end;
$$;

create or replace function public.finance_revoke_access(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := (select auth.uid());
  v_owners integer;
begin
  if v_uid is null or not public.is_finance_owner(v_uid) then
    raise exception 'finance owner only';
  end if;
  select count(*) into v_owners from public.finance_access where access_role = 'owner';
  if exists (
    select 1 from public.finance_access
    where user_id = p_user_id and access_role = 'owner'
  ) and v_owners <= 1 then
    raise exception 'keep at least one finance owner';
  end if;
  delete from public.finance_access where user_id = p_user_id;
end;
$$;

-- Caller's own finance role, plus whether any owner exists yet.
create or replace function public.finance_my_access()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_uid uuid := (select auth.uid());
  v_role text;
  v_has_owner boolean;
begin
  if v_uid is null then
    return jsonb_build_object('role', null, 'has_owner', false);
  end if;
  select access_role into v_role from public.finance_access where user_id = v_uid;
  select exists (select 1 from public.finance_access where access_role = 'owner') into v_has_owner;
  return jsonb_build_object('role', v_role, 'has_owner', v_has_owner);
end;
$$;

-- Monthly payroll cost from pay_stubs. Totals only — no employee names.
create or replace function public.finance_payroll_months()
returns table (
  month text,
  gross_cents bigint,
  employer_cost_cents bigint,
  stub_count integer
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.has_finance_access((select auth.uid())) then
    raise exception 'finance access required';
  end if;
  return query
  select
    to_char(coalesce(s.paid_at, s.created_at), 'YYYY-MM') as month,
    coalesce(sum(s.gross_cents), 0)::bigint as gross_cents,
    coalesce(sum(s.gross_cents + s.employer_cpp_cents + s.employer_ei_cents + s.expense_cents), 0)::bigint as employer_cost_cents,
    count(*)::integer as stub_count
  from public.pay_stubs s
  group by 1
  order by 1;
end;
$$;

-- CRA payroll remittance records, gated to finance access rather than every admin.
create or replace function public.finance_payroll_remittances()
returns table (
  month text,
  remitted_on date,
  amount_cents bigint
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.has_finance_access((select auth.uid())) then
    raise exception 'finance access required';
  end if;
  return query
  select r.month, r.remitted_on, r.amount_cents
  from public.payroll_remittances r
  order by r.month;
end;
$$;

-- Unpaid project invoices. Reuses project_payments instead of copying them.
create or replace function public.finance_open_project_payments()
returns table (
  id uuid,
  project_title text,
  label text,
  amount_cents integer,
  due_date date
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.has_finance_access((select auth.uid())) then
    raise exception 'finance access required';
  end if;
  return query
  select p.id, pr.title, p.label, p.amount_cents, p.due_date
  from public.project_payments p
  join public.projects pr on pr.id = p.project_id
  where p.paid_date is null
  order by p.due_date nulls last, p.created_at;
end;
$$;

revoke all on function public.finance_claim_owner() from public, anon;
revoke all on function public.finance_assign_first_owner(uuid) from public, anon, authenticated;
revoke all on function public.finance_grant_access(uuid, text) from public, anon;
revoke all on function public.finance_revoke_access(uuid) from public, anon;
revoke all on function public.finance_my_access() from public, anon;
revoke all on function public.finance_payroll_months() from public, anon;
revoke all on function public.finance_payroll_remittances() from public, anon;
revoke all on function public.finance_open_project_payments() from public, anon;

grant execute on function public.finance_claim_owner() to authenticated;
grant execute on function public.finance_assign_first_owner(uuid) to service_role;
grant execute on function public.finance_grant_access(uuid, text) to authenticated;
grant execute on function public.finance_revoke_access(uuid) to authenticated;
grant execute on function public.finance_my_access() to authenticated;
grant execute on function public.finance_payroll_months() to authenticated;
grant execute on function public.finance_payroll_remittances() to authenticated;
grant execute on function public.finance_open_project_payments() to authenticated;

-- Grants + RLS. Authenticated may touch the tables; policies decide which rows.
grant select, insert, update, delete on public.finance_access to authenticated;
grant select, insert, update, delete on public.finance_books to authenticated;
grant select, insert, update, delete on public.finance_entries to authenticated;
grant select, insert, update, delete on public.finance_receivables to authenticated;
grant select, insert, update, delete on public.finance_bills to authenticated;
grant select, insert, update, delete on public.finance_imports to authenticated;
grant all on public.finance_access to service_role;
grant all on public.finance_books to service_role;
grant all on public.finance_entries to service_role;
grant all on public.finance_receivables to service_role;
grant all on public.finance_bills to service_role;
grant all on public.finance_imports to service_role;

alter table public.finance_access enable row level security;
alter table public.finance_books enable row level security;
alter table public.finance_entries enable row level security;
alter table public.finance_receivables enable row level security;
alter table public.finance_bills enable row level security;
alter table public.finance_imports enable row level security;

alter table public.finance_access force row level security;
alter table public.finance_books force row level security;
alter table public.finance_entries force row level security;
alter table public.finance_receivables force row level security;
alter table public.finance_bills force row level security;
alter table public.finance_imports force row level security;

-- Allowlist: a person sees their own row; owners see everyone on the list.
drop policy if exists finance_access_select on public.finance_access;
create policy finance_access_select on public.finance_access
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or public.is_finance_owner((select auth.uid()))
  );

-- Direct writes to the allowlist stay closed. Grants go through the owner RPCs.
drop policy if exists finance_access_no_insert on public.finance_access;
drop policy if exists finance_access_no_update on public.finance_access;
drop policy if exists finance_access_no_delete on public.finance_access;

drop policy if exists finance_books_select on public.finance_books;
create policy finance_books_select on public.finance_books
  for select to authenticated
  using (public.has_finance_access((select auth.uid())));
drop policy if exists finance_books_write on public.finance_books;
create policy finance_books_write on public.finance_books
  for update to authenticated
  using (public.has_finance_access((select auth.uid())))
  with check (public.has_finance_access((select auth.uid())));
drop policy if exists finance_books_insert on public.finance_books;
create policy finance_books_insert on public.finance_books
  for insert to authenticated
  with check (public.has_finance_access((select auth.uid())));

drop policy if exists finance_entries_all on public.finance_entries;
create policy finance_entries_all on public.finance_entries
  for all to authenticated
  using (public.has_finance_access((select auth.uid())))
  with check (public.has_finance_access((select auth.uid())));

drop policy if exists finance_receivables_all on public.finance_receivables;
create policy finance_receivables_all on public.finance_receivables
  for all to authenticated
  using (public.has_finance_access((select auth.uid())))
  with check (public.has_finance_access((select auth.uid())));

drop policy if exists finance_bills_all on public.finance_bills;
create policy finance_bills_all on public.finance_bills
  for all to authenticated
  using (public.has_finance_access((select auth.uid())))
  with check (public.has_finance_access((select auth.uid())));

drop policy if exists finance_imports_all on public.finance_imports;
create policy finance_imports_all on public.finance_imports
  for all to authenticated
  using (public.has_finance_access((select auth.uid())))
  with check (public.has_finance_access((select auth.uid())));

drop trigger if exists finance_entries_updated_at on public.finance_entries;
create trigger finance_entries_updated_at before update on public.finance_entries
  for each row execute function public.update_updated_at_column();
drop trigger if exists finance_receivables_updated_at on public.finance_receivables;
create trigger finance_receivables_updated_at before update on public.finance_receivables
  for each row execute function public.update_updated_at_column();
drop trigger if exists finance_bills_updated_at on public.finance_bills;
create trigger finance_bills_updated_at before update on public.finance_bills
  for each row execute function public.update_updated_at_column();
