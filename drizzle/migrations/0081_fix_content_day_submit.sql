-- Content Session fix: every booking request failed with
-- 'missing FROM-clause entry for table "content_day_submit"', because a local
-- variable cannot be qualified with the function name. Same function, labelled block.
create or replace function public.content_day_submit(p_data jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
<<booking>>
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
  from public.rz_phases p where p.release_id = booking.release_id;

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
end booking $$;

revoke all on function public.content_day_submit(jsonb) from public;
grant execute on function public.content_day_submit(jsonb) to authenticated;
