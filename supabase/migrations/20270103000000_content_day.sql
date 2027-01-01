-- Content day booking. Partner studios, creators, packages, extras, hours, and requests.
-- Public reads stay on active catalog rows. Clients see only their own bookings.
-- Prices, addresses, and photos for 3XSR and Networth are placeholders until the team confirms them.

create table if not exists public.content_day_settings (
  id int primary key default 1 check (id = 1),
  deposit_percent int not null default 50 check (deposit_percent between 1 and 100),
  hst_percent int not null default 13 check (hst_percent between 0 and 30),
  deposit_note text not null default '50% deposit holds the date. The balance is due before edited files are delivered. Prices are CAD before 13% HST.',
  updated_at timestamptz not null default now()
);

create table if not exists public.content_day_spots (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  neighbourhood text not null default 'Toronto',
  address text not null default '',
  address_placeholder boolean not null default true,
  vibe text not null default '',
  lat double precision,
  lng double precision,
  pin_approximate boolean not null default true,
  room_rate_cents int not null default 4000 check (room_rate_cents >= 0),
  rate_placeholder boolean not null default false,
  photos text[] not null default '{}',
  photos_placeholder boolean not null default true,
  hours_note text not null default '',
  source_note text not null default '',
  active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.content_day_creators (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  role text not null default 'video' check (role in ('video', 'audio', 'both')),
  bio text not null default '',
  rate_cents int not null default 0 check (rate_cents >= 0),
  rate_placeholder boolean not null default false,
  photo_url text,
  instagram text not null default '',
  active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.content_day_packages (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  hours numeric not null check (hours > 0 and hours <= 12),
  price_cents int not null check (price_cents >= 0),
  price_placeholder boolean not null default false,
  room_included boolean not null default false,
  deliverables text[] not null default '{}',
  blurb text not null default '',
  active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.content_day_extras (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  blurb text not null default '',
  price_cents int not null check (price_cents >= 0),
  later_price_cents int check (later_price_cents is null or later_price_cents >= 0),
  min_qty int not null default 1 check (min_qty >= 0),
  percent int check (percent is null or percent between 0 and 100),
  pricing text not null default 'flat' check (pricing in ('flat', 'reel', 'hourly', 'percent', 'included')),
  price_placeholder boolean not null default true,
  adds_audio boolean not null default false,
  active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.content_day_hours (
  id uuid primary key default gen_random_uuid(),
  owner_kind text not null check (owner_kind in ('spot', 'creator')),
  owner_id uuid not null,
  weekday int not null check (weekday between 0 and 6),
  start_time time not null,
  end_time time not null,
  example boolean not null default true,
  check (end_time > start_time)
);

create table if not exists public.content_day_bookings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  release_id uuid references public.releases(id) on delete set null,
  spot_id uuid references public.content_day_spots(id),
  on_location boolean not null default false,
  room_hours numeric not null default 0,
  room_amount_cents int not null default 0,
  creator_id uuid not null references public.content_day_creators(id),
  package_id uuid not null references public.content_day_packages(id),
  extra_ids uuid[] not null default '{}',
  extra_choices jsonb not null default '[]'::jsonb,
  subtotal_cents int not null default 0,
  hst_cents int not null default 0,
  slot_start timestamptz not null,
  slot_end timestamptz not null,
  hours numeric not null,
  price_cents int not null,
  deposit_cents int not null,
  breakdown jsonb not null default '[]'::jsonb,
  price_note text not null default '',
  status text not null default 'requested' check (status in ('requested', 'approved', 'declined', 'deposit_due', 'confirmed', 'cancelled')),
  client_name text not null default '',
  client_email text not null default '',
  notes text not null default '',
  location_address text not null default '',
  decline_note text not null default '',
  prep jsonb not null default '[]'::jsonb,
  reference_links text[] not null default '{}',
  invoice_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (slot_end > slot_start)
);

create index if not exists content_day_bookings_user_idx on public.content_day_bookings (user_id, created_at desc);
create index if not exists content_day_bookings_slot_idx on public.content_day_bookings (spot_id, creator_id, slot_start);
create index if not exists content_day_hours_owner_idx on public.content_day_hours (owner_kind, owner_id, weekday);

alter table public.content_day_settings enable row level security;
alter table public.content_day_spots enable row level security;
alter table public.content_day_creators enable row level security;
alter table public.content_day_packages enable row level security;
alter table public.content_day_extras enable row level security;
alter table public.content_day_hours enable row level security;
alter table public.content_day_bookings enable row level security;

create or replace function public.content_day_is_team()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_team_member((select auth.uid()));
$$;

revoke all on function public.content_day_is_team() from public;
grant execute on function public.content_day_is_team() to anon, authenticated;

drop policy if exists content_day_settings_read on public.content_day_settings;
create policy content_day_settings_read on public.content_day_settings for select using (true);
drop policy if exists content_day_settings_write on public.content_day_settings;
create policy content_day_settings_write on public.content_day_settings for all using (public.content_day_is_team()) with check (public.content_day_is_team());

drop policy if exists content_day_spots_read on public.content_day_spots;
create policy content_day_spots_read on public.content_day_spots for select using (active or public.content_day_is_team());
drop policy if exists content_day_spots_write on public.content_day_spots;
create policy content_day_spots_write on public.content_day_spots for all using (public.content_day_is_team()) with check (public.content_day_is_team());

drop policy if exists content_day_creators_read on public.content_day_creators;
create policy content_day_creators_read on public.content_day_creators for select using (active or public.content_day_is_team());
drop policy if exists content_day_creators_write on public.content_day_creators;
create policy content_day_creators_write on public.content_day_creators for all using (public.content_day_is_team()) with check (public.content_day_is_team());

drop policy if exists content_day_packages_read on public.content_day_packages;
create policy content_day_packages_read on public.content_day_packages for select using (active or public.content_day_is_team());
drop policy if exists content_day_packages_write on public.content_day_packages;
create policy content_day_packages_write on public.content_day_packages for all using (public.content_day_is_team()) with check (public.content_day_is_team());

drop policy if exists content_day_extras_read on public.content_day_extras;
create policy content_day_extras_read on public.content_day_extras for select using (active or public.content_day_is_team());
drop policy if exists content_day_extras_write on public.content_day_extras;
create policy content_day_extras_write on public.content_day_extras for all using (public.content_day_is_team()) with check (public.content_day_is_team());

drop policy if exists content_day_hours_read on public.content_day_hours;
create policy content_day_hours_read on public.content_day_hours for select using (true);
drop policy if exists content_day_hours_write on public.content_day_hours;
create policy content_day_hours_write on public.content_day_hours for all using (public.content_day_is_team()) with check (public.content_day_is_team());

drop policy if exists content_day_bookings_read on public.content_day_bookings;
create policy content_day_bookings_read on public.content_day_bookings
  for select using (user_id = (select auth.uid()) or public.content_day_is_team());
grant select on public.content_day_settings, public.content_day_spots, public.content_day_creators, public.content_day_packages, public.content_day_extras, public.content_day_hours to anon, authenticated;
grant select, insert, update, delete on public.content_day_settings, public.content_day_spots, public.content_day_creators, public.content_day_packages, public.content_day_extras, public.content_day_hours to authenticated;
grant select on public.content_day_bookings to authenticated;

insert into public.content_day_settings (id) values (1) on conflict (id) do nothing;

insert into public.content_day_spots (id, slug, name, neighbourhood, address, address_placeholder, vibe, lat, lng, pin_approximate, room_rate_cents, rate_placeholder, photos, photos_placeholder, hours_note, source_note, active, sort_order)
values
  ('11111111-1111-4111-8111-111111111111', '3xsr', '3XSR', 'Richmond Hill',
   '10330 Yonge St, Unit 1, Richmond Hill, ON', false,
   'Recording studio on Yonge Street. Savage Sound Studio Recordz.',
   43.8791813, -79.4393057, false, 4000, false,
   array['/book/3xsr-control.webp','/book/3xsr-booth.webp','/book/3xsr-lounge.webp'], false,
   'Monday to Friday 10 AM to 8 PM. Saturday 11 AM to 6 PM. Sunday closed.',
   'Address, hours, and Instagram @3xsr_studio from https://www.3xsr.ca/. Photos from that site gallery. Coordinates from OpenStreetMap for 10330 Yonge Street. Studio room is a Rhozeland add-on at $40/hr by default, editable per partner.',
   true, 1),
  ('22222222-2222-4222-8222-222222222222', 'networth', 'NETWRTH', 'New Toronto, Etobicoke',
   '300 New Toronto Street, Toronto, ON', false,
   'Creative studio with recording rooms, a live room, and a lounge.',
   43.6046900, -79.5173100, false, 4000, false,
   array['/book/netwrth-studio-a.webp','/book/netwrth-live.webp','/book/netwrth-lounge.webp'], false,
   'Sessions by appointment. Times are confirmed when you book.',
   'Address and room photos from https://www.netwrthstudio.com/. That site links Instagram @netwrth.wrld, confirmed on the public profile embed. Coordinates from OpenStreetMap for 300 New Toronto Street. Studio room is a Rhozeland add-on at $40/hr by default, editable per partner.',
   true, 2)
on conflict (id) do nothing;

insert into public.content_day_creators (id, slug, name, role, bio, rate_cents, rate_placeholder, photo_url, instagram, active, sort_order)
values
  ('33333333-3333-4333-8333-333333333333', 'michael-le', 'Michael Lé', 'video',
   'Shoots content for brands like Vibrant, EB Games and Drambuie.',
   0, false, '/images/team-michael.webp', '@indolestic', true, 1)
on conflict (id) do nothing;

insert into public.content_day_packages (id, slug, name, hours, price_cents, price_placeholder, room_included, deliverables, blurb, active, sort_order)
values
  ('44444444-4444-4444-8444-444444444441', 'starter', 'Entry', 2, 15000, false, false,
   array['About 2 hours','Photos, short clips and audio','Raw files'],
   'About 2 hours. $150 CAD before HST. The shooter captures photos, short clips and audio, plus the raw files.', true, 1),
  ('44444444-4444-4444-8444-444444444442', 'half-day', 'Half day', 4, 35000, false, false,
   array['About 4 hours','Photos, short clips and audio','Raw files'],
   'About 4 hours. $350 CAD before HST. Photos, short clips, audio, and the raw files.', true, 2),
  ('44444444-4444-4444-8444-444444444443', 'full-day', 'Full day', 8, 65000, false, false,
   array['About 8 hours','Photos, short clips and audio','Raw files'],
   'About 8 hours. $650 CAD before HST. Photos, short clips, audio, and the raw files.', true, 3)
on conflict (id) do nothing;

insert into public.content_day_extras (id, slug, name, blurb, price_cents, later_price_cents, min_qty, percent, pricing, price_placeholder, adds_audio, active, sort_order)
values
  ('55555555-5555-4555-8555-555555555551', 'edited-reel', 'Edited reel', '$75 each. From the 4th reel onward, $60 each.', 7500, 6000, 1, null, 'reel', false, false, true, 1),
  ('55555555-5555-4555-8555-555555555554', 'audio-specialist', 'Audio specialist or recording', '$75 per hour, 2-hour minimum.', 7500, null, 2, null, 'hourly', false, true, true, 2),
  ('55555555-5555-4555-8555-555555555555', 'rush', 'Rush delivery within 48h', '+25% of the subtotal.', 0, null, 1, 25, 'percent', false, false, true, 3),
  ('55555555-5555-4555-8555-555555555556', 'raw-footage', 'Raw footage', 'Included.', 0, null, 1, null, 'included', false, false, true, 4)
on conflict (id) do nothing;

-- Michael's hours are examples until he confirms them.
insert into public.content_day_hours (owner_kind, owner_id, weekday, start_time, end_time, example)
select 'creator', '33333333-3333-4333-8333-333333333333', d, time '10:00', time '18:00', true
from generate_series(1, 5) as d
where not exists (
  select 1 from public.content_day_hours h
  where h.owner_kind = 'creator' and h.owner_id = '33333333-3333-4333-8333-333333333333'
);

-- 3XSR public hours from 3xsr.ca. Saturday is shorter. Sunday stays closed.
insert into public.content_day_hours (owner_kind, owner_id, weekday, start_time, end_time, example)
select 'spot', '11111111-1111-4111-8111-111111111111', d, time '10:00', time '20:00', false
from generate_series(1, 5) as d
where not exists (
  select 1 from public.content_day_hours h
  where h.owner_kind = 'spot' and h.owner_id = '11111111-1111-4111-8111-111111111111'
);
insert into public.content_day_hours (owner_kind, owner_id, weekday, start_time, end_time, example)
select 'spot', '11111111-1111-4111-8111-111111111111', 6, time '11:00', time '18:00', false
where not exists (
  select 1 from public.content_day_hours h
  where h.owner_kind = 'spot' and h.owner_id = '11111111-1111-4111-8111-111111111111' and h.weekday = 6
);

-- NETWRTH hours are not published on its site or public Instagram profile. These weekday windows are examples.
insert into public.content_day_hours (owner_kind, owner_id, weekday, start_time, end_time, example)
select 'spot', '22222222-2222-4222-8222-222222222222', d, time '10:00', time '18:00', true
from generate_series(1, 5) as d
where not exists (
  select 1 from public.content_day_hours h
  where h.owner_kind = 'spot' and h.owner_id = '22222222-2222-4222-8222-222222222222'
);

drop function if exists public.content_day_price(uuid, uuid, uuid, jsonb);

create or replace function public.content_day_price(
  p_package uuid,
  p_spot uuid,
  p_creator uuid,
  p_extras jsonb,
  p_room_hours numeric default null
) returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  pkg public.content_day_packages%rowtype;
  spot public.content_day_spots%rowtype;
  creator public.content_day_creators%rowtype;
  extra public.content_day_extras%rowtype;
  lines jsonb := '[]'::jsonb;
  total int := 0;
  note text := '';
  deposit_pct int;
  hst_pct int;
  choice jsonb;
  qty int;
  line_cents int;
  subtotal int;
  hst int;
begin
  select * into pkg from public.content_day_packages where id = p_package and active;
  if p_spot is not null then
    select * into spot from public.content_day_spots where id = p_spot and active;
  end if;
  select * into creator from public.content_day_creators where id = p_creator and active;
  if pkg.id is null or creator.id is null or (p_spot is not null and spot.id is null) then
    raise exception 'Pick an open package and creator';
  end if;
  lines := lines || jsonb_build_array(jsonb_build_object('label', pkg.name, 'cents', pkg.price_cents, 'placeholder', pkg.price_placeholder));
  total := total + pkg.price_cents;
  if pkg.price_placeholder then note := 'Some prices are examples to confirm.'; end if;
  if p_spot is null then
    lines := lines || jsonb_build_array(jsonb_build_object('label', 'No studio — on location / your space', 'cents', 0, 'included', true));
  else
    qty := greatest(1, round(coalesce(p_room_hours, pkg.hours))::int);
    line_cents := qty * coalesce(spot.room_rate_cents, 4000);
    lines := lines || jsonb_build_array(jsonb_build_object(
      'label', 'Studio room at ' || spot.name || ' · ' || qty || ' hrs · $' || (line_cents / 100),
      'cents', line_cents
    ));
    total := total + line_cents;
  end if;
  if creator.rate_cents > 0 then
    lines := lines || jsonb_build_array(jsonb_build_object('label', creator.name, 'cents', creator.rate_cents, 'placeholder', creator.rate_placeholder));
    total := total + creator.rate_cents;
    if creator.rate_placeholder then note := 'Some prices are examples to confirm.'; end if;
  else
    lines := lines || jsonb_build_array(jsonb_build_object('label', creator.name, 'cents', 0, 'placeholder', false, 'included', true));
  end if;
  lines := lines || jsonb_build_array(jsonb_build_object('label', 'Raw footage', 'cents', 0, 'included', true));
  for choice in select * from jsonb_array_elements(coalesce(p_extras, '[]'::jsonb)) loop
    select * into extra from public.content_day_extras where id = (choice->>'id')::uuid and active;
    if extra.id is null then raise exception 'That extra is not available'; end if;
    if extra.pricing = 'included' or extra.pricing = 'percent' then continue; end if;
    qty := greatest(extra.min_qty, coalesce((choice->>'qty')::int, extra.min_qty));
    if extra.pricing = 'reel' then
      line_cents := least(qty, 3) * extra.price_cents + greatest(qty - 3, 0) * coalesce(extra.later_price_cents, extra.price_cents);
      lines := lines || jsonb_build_array(jsonb_build_object('label', extra.name || ' × ' || qty, 'cents', line_cents, 'placeholder', extra.price_placeholder));
    elsif extra.pricing = 'hourly' then
      line_cents := qty * extra.price_cents;
      lines := lines || jsonb_build_array(jsonb_build_object('label', extra.name || ' × ' || qty || 'h', 'cents', line_cents, 'placeholder', extra.price_placeholder));
    else
      line_cents := extra.price_cents;
      lines := lines || jsonb_build_array(jsonb_build_object('label', extra.name, 'cents', line_cents, 'placeholder', extra.price_placeholder));
    end if;
    total := total + line_cents;
  end loop;
  for choice in select * from jsonb_array_elements(coalesce(p_extras, '[]'::jsonb)) loop
    select * into extra from public.content_day_extras where id = (choice->>'id')::uuid and active and pricing = 'percent';
    if extra.id is null then continue; end if;
    line_cents := round(total * coalesce(extra.percent, 0) / 100.0);
    lines := lines || jsonb_build_array(jsonb_build_object('label', extra.name, 'cents', line_cents));
    total := total + line_cents;
  end loop;
  subtotal := total;
  select deposit_percent, hst_percent into deposit_pct, hst_pct from public.content_day_settings where id = 1;
  hst := round(subtotal * coalesce(hst_pct, 13) / 100.0);
  total := subtotal + hst;
  return jsonb_build_object(
    'lines', lines,
    'subtotal_cents', subtotal,
    'hst_cents', hst,
    'hst_percent', coalesce(hst_pct, 13),
    'total_cents', total,
    'deposit_cents', greatest(100, round(total * coalesce(deposit_pct, 50) / 100.0)),
    'hours', pkg.hours,
    'note', note
  );
end $$;

revoke all on function public.content_day_price(uuid, uuid, uuid, jsonb, numeric) from public;
grant execute on function public.content_day_price(uuid, uuid, uuid, jsonb, numeric) to anon, authenticated;

create or replace function public.content_day_submit(p_data jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := (select auth.uid());
  spot public.content_day_spots%rowtype;
  creator public.content_day_creators%rowtype;
  pkg public.content_day_packages%rowtype;
  priced jsonb;
  start_at timestamptz;
  end_at timestamptz;
  extras uuid[];
  release_id uuid;
  booking_id uuid;
  clash int;
  email text;
  display text;
begin
  if uid is null then raise exception 'sign in required'; end if;
  start_at := (p_data->>'slot_start')::timestamptz;
  if start_at is null or start_at < now() + interval '12 hours' then
    raise exception 'Pick a later open time';
  end if;
  if coalesce((p_data->>'on_location')::boolean, false) or coalesce(p_data->>'spot_id', '') = '' then
    spot := null;
  else
    select * into spot from public.content_day_spots where id = (p_data->>'spot_id')::uuid and active;
  end if;
  select * into creator from public.content_day_creators where id = (p_data->>'creator_id')::uuid and active;
  select * into pkg from public.content_day_packages where id = (p_data->>'package_id')::uuid and active;
  if creator.id is null or pkg.id is null or (spot.id is null and not coalesce((p_data->>'on_location')::boolean, false) and coalesce(p_data->>'spot_id', '') <> '') then
    raise exception 'Pick an open package, spot, and creator';
  end if;
  if spot.id is null and not coalesce((p_data->>'on_location')::boolean, false) then
    raise exception 'Pick a studio, or choose on location';
  end if;
  if spot.id is null and length(trim(coalesce(p_data->>'location_address', ''))) < 4 then
    raise exception 'Add the address for your space';
  end if;
  priced := public.content_day_price(pkg.id, spot.id, creator.id, coalesce(p_data->'extras', '[]'::jsonb), coalesce((p_data->>'room_hours')::numeric, pkg.hours));
  extras := coalesce(array(select (choice->>'id')::uuid from jsonb_array_elements(coalesce(p_data->'extras', '[]'::jsonb)) as choice), '{}');
  end_at := start_at + make_interval(mins => round(pkg.hours * 60)::int);
  select count(*) into clash
  from public.content_day_bookings b
  where b.status not in ('declined', 'cancelled')
    and ((spot.id is not null and b.spot_id = spot.id) or b.creator_id = creator.id)
    and b.slot_start < end_at and b.slot_end > start_at;
  if clash > 0 then raise exception 'That time was just taken. Pick another slot.'; end if;

  email := left(coalesce(p_data->>'client_email', ''), 200);
  display := left(coalesce(nullif(p_data->>'client_name', ''), 'Rhozeland client'), 100);

  insert into public.releases (
    owner_token, user_id, title, creator_name, creator_email, kind, client_status, status, answers, budget_cents
  ) values (
    replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''),
    uid,
    left(pkg.name || ' at ' || coalesce(spot.name, 'your space'), 120),
    display,
    email,
    'client',
    'pending_approval',
    'draft',
    jsonb_build_object(
      'flow', 'content-day',
      'making', 'Content session at ' || coalesce(spot.name, 'your space') || ' with ' || creator.name,
      'spot', coalesce(spot.name, 'On location'),
      'creator', creator.name,
      'package', pkg.name,
      'slot_start', start_at,
      'visibility', 'private'
    ),
    (priced->>'total_cents')::int
  ) returning id into release_id;

  insert into public.rz_boards (id, release_id) values (release_id, release_id) on conflict (id) do nothing;
  insert into public.rz_phases (release_id, position, title, status) values
    (release_id, 1, 'Prep', 'upcoming'),
    (release_id, 2, 'Shoot day', 'upcoming'),
    (release_id, 3, 'Editing', 'upcoming'),
    (release_id, 4, 'Delivery', 'upcoming');
  insert into public.rz_milestones (release_id, phase_id, position, title, deliverable, status)
  select p.release_id, p.id, p.position, p.title, '', 'planned'
  from public.rz_phases p where p.release_id = content_day_submit.release_id;

  insert into public.content_day_bookings (
    user_id, release_id, spot_id, on_location, room_hours, room_amount_cents, creator_id, package_id, extra_ids, extra_choices,
    slot_start, slot_end, hours, price_cents, deposit_cents, subtotal_cents, hst_cents, breakdown, price_note,
    status, client_name, client_email, notes, location_address, prep
  ) values (
    uid, release_id, spot.id, spot.id is null, case when spot.id is null then 0 else coalesce((p_data->>'room_hours')::numeric, pkg.hours) end,
    case when spot.id is null then 0 else round(coalesce((p_data->>'room_hours')::numeric, pkg.hours))::int * coalesce(spot.room_rate_cents, 4000) end,
    creator.id, pkg.id, extras, coalesce(p_data->'extras', '[]'::jsonb),
    start_at, end_at, pkg.hours, (priced->>'total_cents')::int, (priced->>'deposit_cents')::int,
    (priced->>'subtotal_cents')::int, (priced->>'hst_cents')::int,
    priced->'lines', coalesce(priced->>'note', ''),
    'requested', display, email, left(coalesce(p_data->>'notes', ''), 2000),
    case when spot.id is null then left(trim(coalesce(p_data->>'location_address', '')), 240) else '' end,
    jsonb_build_array(
      jsonb_build_object('id', 'time', 'label', 'Confirm the shoot time still works', 'done', false),
      jsonb_build_object('id', 'refs', 'label', 'Upload references and moodboard links', 'done', false),
      jsonb_build_object('id', 'shots', 'label', 'List the shots you need', 'done', false),
      jsonb_build_object('id', 'look', 'label', 'Plan outfits, props, and arrival', 'done', false)
    )
  ) returning id into booking_id;

  insert into public.intake_requests (contact_name, contact_email, cart, message, status, release_id)
  values (
    display, email,
    jsonb_build_object('flow', 'content-day', 'booking_id', booking_id, 'spot', coalesce(spot.name, 'On location'), 'slot_start', start_at),
    'Content session request at ' || coalesce(spot.name, 'your space') || ' with ' || creator.name,
    'pending',
    release_id
  );

  return jsonb_build_object('booking_id', booking_id, 'release_id', release_id, 'status', 'requested');
end $$;

revoke all on function public.content_day_submit(jsonb) from public;
grant execute on function public.content_day_submit(jsonb) to authenticated;

create or replace function public.content_day_decide(p_booking uuid, p_approve boolean, p_note text default '')
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  row public.content_day_bookings%rowtype;
begin
  if not public.is_team_member((select auth.uid())) then raise exception 'team only'; end if;
  select * into row from public.content_day_bookings where id = p_booking;
  if row.id is null then raise exception 'booking not found'; end if;
  if row.status <> 'requested' then raise exception 'This request is already decided'; end if;
  if p_approve then
    update public.content_day_bookings
      set status = 'deposit_due', updated_at = now(), decline_note = ''
      where id = row.id;
    update public.releases set client_status = 'deposit_pending' where id = row.release_id;
    update public.intake_requests set status = 'converted' where release_id = row.release_id and status in ('pending', 'new', 'concierge');
    perform public.rz_notify(row.user_id, row.release_id, 'Your content session is approved. Pay the deposit to confirm the time.', 'project_approved', '/workspace/' || row.release_id::text, 'client');
    return jsonb_build_object('booking_id', row.id, 'release_id', row.release_id, 'status', 'deposit_due', 'deposit_cents', row.deposit_cents);
  end if;
  update public.content_day_bookings
    set status = 'declined', decline_note = left(coalesce(p_note, ''), 500), updated_at = now()
    where id = row.id;
  update public.releases set client_status = 'cancelled' where id = row.release_id;
  update public.intake_requests set status = 'cancelled' where release_id = row.release_id;
  perform public.rz_notify(row.user_id, row.release_id, 'Rhozeland could not take this content session. Open the workspace for the note.', 'project_declined', '/workspace/' || row.release_id::text, 'client');
  return jsonb_build_object('booking_id', row.id, 'release_id', row.release_id, 'status', 'declined');
end $$;

revoke all on function public.content_day_decide(uuid, boolean, text) from public;
grant execute on function public.content_day_decide(uuid, boolean, text) to authenticated;

-- Team can change the stored price or extras before approval. The client never sets the charge.
create or replace function public.content_day_adjust(p_booking uuid, p_price_cents int, p_deposit_cents int, p_extra_ids uuid[], p_note text default '')
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_team_member((select auth.uid())) then raise exception 'team only'; end if;
  update public.content_day_bookings
    set price_cents = greatest(0, p_price_cents),
        deposit_cents = greatest(100, p_deposit_cents),
        extra_ids = coalesce(p_extra_ids, extra_ids),
        price_note = left(coalesce(p_note, price_note), 500),
        updated_at = now()
    where id = p_booking and status = 'requested';
  if not found then raise exception 'Only a waiting request can be adjusted'; end if;
end $$;

revoke all on function public.content_day_adjust(uuid, int, int, uuid[], text) from public;
grant execute on function public.content_day_adjust(uuid, int, int, uuid[], text) to authenticated;

create or replace function public.content_day_save_prep(p_booking uuid, p_prep jsonb, p_links text[])
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.content_day_bookings
    set prep = coalesce(p_prep, prep),
        reference_links = coalesce(p_links, reference_links),
        updated_at = now()
    where id = p_booking and user_id = (select auth.uid());
  if not found then raise exception 'booking not found'; end if;
end $$;

revoke all on function public.content_day_save_prep(uuid, jsonb, text[]) from public;
grant execute on function public.content_day_save_prep(uuid, jsonb, text[]) to authenticated;

create or replace function public.content_day_for_release(p_release uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  row public.content_day_bookings%rowtype;
  spot_name text;
  creator_name text;
  package_name text;
begin
  select * into row from public.content_day_bookings where release_id = p_release;
  if row.id is null then return null; end if;
  if row.user_id is distinct from (select auth.uid()) and not public.is_team_member((select auth.uid())) then
    raise exception 'not allowed';
  end if;
  if row.on_location or row.spot_id is null then
    spot_name := coalesce(nullif(trim(row.location_address), ''), 'Your space');
  else
    select name into spot_name from public.content_day_spots where id = row.spot_id;
  end if;
  select name into creator_name from public.content_day_creators where id = row.creator_id;
  select name into package_name from public.content_day_packages where id = row.package_id;
  return to_jsonb(row) || jsonb_build_object('spot_name', coalesce(spot_name, 'On location'), 'creator_name', creator_name, 'package_name', package_name);
end $$;

revoke all on function public.content_day_for_release(uuid) from public;
grant execute on function public.content_day_for_release(uuid) to authenticated;

-- A paid content-day deposit confirms the booking.
-- Other projects keep the current path: payment moves them to in production and does not award points.
create or replace function public.rz_on_deposit_paid(p_release uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_owner uuid; v_flow text;
begin
  select answers->>'flow' into v_flow from public.releases where id = p_release;
  if v_flow = 'content-day' then
    update public.releases set client_status = 'deposit_paid' where id = p_release and kind = 'client' returning user_id into v_owner;
    update public.content_day_bookings set status = 'confirmed', updated_at = now() where release_id = p_release and status in ('approved', 'deposit_due');
    perform public.rz_notify(v_owner, p_release, 'Your deposit is in. The content session is confirmed.', 'payment', '/workspace/' || p_release::text, 'client');
    return;
  end if;
  update public.releases set client_status = 'in_production' where id = p_release and kind = 'client' returning user_id into v_owner;
  perform public.rz_notify(v_owner, p_release, 'Your payment is in. The project is in production.', 'payment', '/workspace/' || p_release::text, 'client');
end $$;

revoke all on function public.rz_on_deposit_paid(uuid) from public, anon, authenticated;
grant execute on function public.rz_on_deposit_paid(uuid) to service_role;

-- Partner "List your space" requests. Public submit never publishes a spot.
create table if not exists public.content_day_space_requests (
  id uuid primary key default gen_random_uuid(),
  space_name text not null,
  contact_name text not null,
  contact_email text not null,
  address text not null default '',
  neighbourhood text not null default '',
  description text not null default '',
  hours_note text not null default '',
  photo_urls text[] not null default '{}',
  status text not null default 'pending' check (status in ('pending', 'approved', 'declined')),
  spot_id uuid references public.content_day_spots(id) on delete set null,
  review_note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.content_day_space_requests enable row level security;
drop policy if exists content_day_space_requests_read on public.content_day_space_requests;
create policy content_day_space_requests_read on public.content_day_space_requests
  for select using (public.content_day_is_team());
drop policy if exists content_day_space_requests_write on public.content_day_space_requests;
create policy content_day_space_requests_write on public.content_day_space_requests
  for all using (public.content_day_is_team()) with check (public.content_day_is_team());
grant select, update on public.content_day_space_requests to authenticated;

create or replace function public.content_day_request_space(p_data jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  request_id uuid;
  email text := left(lower(trim(coalesce(p_data->>'contact_email', ''))), 200);
  space_name text := left(trim(coalesce(p_data->>'space_name', '')), 120);
  contact_name text := left(trim(coalesce(p_data->>'contact_name', '')), 100);
begin
  if space_name = '' or contact_name = '' or email = '' or position('@' in email) = 0 then
    raise exception 'Add the space name, your name, and an email';
  end if;
  insert into public.content_day_space_requests (
    space_name, contact_name, contact_email, address, neighbourhood, description, hours_note, photo_urls
  ) values (
    space_name,
    contact_name,
    email,
    left(trim(coalesce(p_data->>'address', '')), 240),
    left(trim(coalesce(p_data->>'neighbourhood', '')), 80),
    left(trim(coalesce(p_data->>'description', '')), 2000),
    left(trim(coalesce(p_data->>'hours_note', '')), 400),
    coalesce(array(select left(trim(value), 400) from jsonb_array_elements_text(coalesce(p_data->'photo_urls', '[]'::jsonb)) as value where trim(value) <> ''), '{}')
  ) returning id into request_id;
  return jsonb_build_object('id', request_id, 'status', 'pending');
end $$;

revoke all on function public.content_day_request_space(jsonb) from public;
grant execute on function public.content_day_request_space(jsonb) to anon, authenticated;

create or replace function public.content_day_review_space(p_id uuid, p_approve boolean, p_note text default '')
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  req public.content_day_space_requests%rowtype;
  new_spot uuid;
  slug_base text;
  slug_try text;
  n int := 0;
begin
  if not public.content_day_is_team() then raise exception 'team only'; end if;
  select * into req from public.content_day_space_requests where id = p_id;
  if req.id is null then raise exception 'request not found'; end if;
  if req.status <> 'pending' then raise exception 'This request is already decided'; end if;
  if not p_approve then
    update public.content_day_space_requests
      set status = 'declined', review_note = left(coalesce(p_note, ''), 400), updated_at = now()
      where id = req.id;
    return jsonb_build_object('id', req.id, 'status', 'declined');
  end if;
  slug_base := trim(both '-' from regexp_replace(lower(req.space_name), '[^a-z0-9]+', '-', 'g'));
  if slug_base = '' then slug_base := 'partner'; end if;
  slug_try := slug_base;
  while exists (select 1 from public.content_day_spots s where s.slug = slug_try) loop
    n := n + 1;
    slug_try := slug_base || '-' || n;
  end loop;
  insert into public.content_day_spots (
    slug, name, neighbourhood, address, address_placeholder, vibe, room_rate_cents, rate_placeholder,
    photos, photos_placeholder, hours_note, source_note, active, sort_order
  ) values (
    slug_try, req.space_name, coalesce(nullif(req.neighbourhood, ''), 'Toronto'), req.address, req.address = '',
    req.description, 4000, false, req.photo_urls, coalesce(array_length(req.photo_urls, 1), 0) = 0,
    req.hours_note, 'From a List your space request. Confirm the pin, photos, hours, and room rate before publishing.',
    false, 100
  ) returning id into new_spot;
  insert into public.content_day_hours (owner_kind, owner_id, weekday, start_time, end_time, example)
  select 'spot', new_spot, d, '10:00', '18:00', true from generate_series(1, 5) as d;
  update public.content_day_space_requests
    set status = 'approved', spot_id = new_spot, review_note = left(coalesce(p_note, ''), 400), updated_at = now()
    where id = req.id;
  return jsonb_build_object('id', req.id, 'status', 'approved', 'spot_id', new_spot);
end $$;

revoke all on function public.content_day_review_space(uuid, boolean, text) from public;
grant execute on function public.content_day_review_space(uuid, boolean, text) to authenticated;

create or replace function public.content_day_partner_revenue()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.content_day_is_team() then raise exception 'team only'; end if;
  return coalesce((
    with totals as (
      select
        s.id,
        s.name,
        s.sort_order,
        coalesce(sum(b.room_hours) filter (where b.slot_start >= date_trunc('week', now()) and b.slot_start < date_trunc('week', now()) + interval '7 days'), 0) as week_hours,
        coalesce(sum(b.room_amount_cents) filter (where b.slot_start >= date_trunc('week', now()) and b.slot_start < date_trunc('week', now()) + interval '7 days'), 0) as week_cents,
        coalesce(sum(b.room_hours) filter (where b.slot_start >= date_trunc('month', now()) and b.slot_start < date_trunc('month', now()) + interval '1 month'), 0) as month_hours,
        coalesce(sum(b.room_amount_cents) filter (where b.slot_start >= date_trunc('month', now()) and b.slot_start < date_trunc('month', now()) + interval '1 month'), 0) as month_cents,
        coalesce(sum(b.room_hours), 0) as total_hours,
        coalesce(sum(b.room_amount_cents), 0) as total_cents,
        coalesce(sum(b.room_hours) filter (where b.slot_start >= now()), 0) as upcoming_hours,
        coalesce(sum(b.room_amount_cents) filter (where b.slot_start >= now()), 0) as upcoming_cents
      from public.content_day_spots s
      left join public.content_day_bookings b
        on b.spot_id = s.id and b.status not in ('declined', 'cancelled')
      group by s.id, s.name, s.sort_order
    )
    select jsonb_agg(jsonb_build_object(
      'spot_id', id,
      'name', name,
      'week_hours', week_hours,
      'week_cents', week_cents,
      'month_hours', month_hours,
      'month_cents', month_cents,
      'total_hours', total_hours,
      'total_cents', total_cents,
      'upcoming_hours', upcoming_hours,
      'upcoming_cents', upcoming_cents
    ) order by sort_order, name)
    from totals
  ), '[]'::jsonb);
end $$;

revoke all on function public.content_day_partner_revenue() from public;
grant execute on function public.content_day_partner_revenue() to authenticated;

insert into storage.buckets (id, name, public)
values ('content-day-media', 'content-day-media', false)
on conflict (id) do update set public = false;

drop policy if exists content_day_media_read on storage.objects;
create policy content_day_media_read on storage.objects
  for select using (bucket_id = 'content-day-media');
drop policy if exists content_day_media_write on storage.objects;
create policy content_day_media_write on storage.objects
  for insert to authenticated
  with check (bucket_id = 'content-day-media' and public.content_day_is_team());
drop policy if exists content_day_media_update on storage.objects;
create policy content_day_media_update on storage.objects
  for update to authenticated
  using (bucket_id = 'content-day-media' and public.content_day_is_team())
  with check (bucket_id = 'content-day-media' and public.content_day_is_team());
drop policy if exists content_day_media_delete on storage.objects;
create policy content_day_media_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'content-day-media' and public.content_day_is_team());

-- Replace the internal seed note if an earlier run of this file already inserted it.
update public.content_day_creators
set bio = 'Shoots content for brands like Vibrant, EB Games and Drambuie.'
where id = '33333333-3333-4333-8333-333333333333'
  and bio = 'Founder of Rhozeland. Shoots the content session. More creators can be added here later.';

update public.content_day_spots
set hours_note = 'Monday to Friday 10 AM to 8 PM. Saturday 11 AM to 6 PM. Sunday closed.'
where id = '11111111-1111-4111-8111-111111111111'
  and hours_note = 'Monday to Friday 10 AM to 8 PM. Saturday 11 AM to 6 PM. Sunday closed. Source: 3xsr.ca.';

update public.content_day_spots
set hours_note = 'Sessions by appointment. Times are confirmed when you book.'
where id = '22222222-2222-4222-8222-222222222222'
  and hours_note = 'Hours are not posted on the site or @netwrth.wrld. Example weekday hours stay editable.';
