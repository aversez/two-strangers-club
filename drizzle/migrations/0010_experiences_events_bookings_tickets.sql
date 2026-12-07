create or replace function public.is_event_manager(_user_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role in ('admin','super_admin','event_manager'))
$$;
revoke execute on function public.is_event_manager(uuid) from public, anon;
grant execute on function public.is_event_manager(uuid) to authenticated, service_role;

create table public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 3 and 120),
  summary text not null default '' check (char_length(summary) <= 240),
  description text not null default '' check (char_length(description) <= 6000),
  category text not null check (category in ('private_dinner','cocktail_evening','exclusive_party','singles_meetup','couples_experience','secret_location','wellness_retreat','luxury_weekend','adventure','cultural','group_travel','networking','private_celebration','curated_social')),
  is_signature boolean not null default false,
  cover_image text,
  city text not null check (char_length(city) between 1 and 80),
  area text,
  starts_at timestamptz not null,
  ends_at timestamptz,
  registration_deadline timestamptz,
  capacity int not null check (capacity between 1 and 5000),
  price_cents int not null default 0 check (price_cents >= 0),
  audience text not null default 'everyone' check (audience in ('everyone','individuals','couples')),
  requirements text,
  includes text,
  cancellation_policy text,
  organizer_name text not null default 'TWO STRANGERS',
  booking_mode text not null default 'instant' check (booking_mode in ('instant','approval')),
  status text not null default 'draft' check (status in ('draft','published','cancelled')),
  is_demo boolean not null default false,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index events_starts_idx on public.events (status, starts_at);
grant all on public.events to service_role;
alter table public.events enable row level security;

create table public.event_private (
  event_id uuid primary key references public.events(id) on delete cascade,
  address text,
  arrival_notes text
);
grant all on public.event_private to service_role;
alter table public.event_private enable row level security;

create table public.event_bookings (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  status text not null check (status in ('applied','waitlisted','awaiting_payment','confirmed','declined','cancelled')),
  seats int not null check (seats between 1 and 2),
  note text check (note is null or char_length(note) <= 500),
  ticket_code text unique,
  checked_in_at timestamptz,
  checked_in_by uuid,
  decided_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index event_bookings_active_idx on public.event_bookings (event_id, profile_id) where status not in ('cancelled','declined');
create index event_bookings_profile_idx on public.event_bookings (profile_id);
grant select on public.event_bookings to authenticated;
grant all on public.event_bookings to service_role;
alter table public.event_bookings enable row level security;
create policy "Members read own bookings" on public.event_bookings for select to authenticated using (profile_id = public.my_entity_id());

create trigger events_updated before update on public.events for each row execute function public.set_updated_at();
create trigger event_bookings_updated before update on public.event_bookings for each row execute function public.set_updated_at();

alter table public.notification_preferences drop constraint if exists notification_preferences_type_check;
alter table public.notification_preferences add constraint notification_preferences_type_check
  check (type in ('connection_request','connection_accepted','message','post_reaction','post_comment','mention','follow','event'));

-- ============ helpers ============
create or replace function public.event_seats_taken(_event_id uuid)
returns int language sql stable security definer set search_path = public as $$
  select coalesce(sum(seats), 0)::int from public.event_bookings where event_id = _event_id and status in ('confirmed','awaiting_payment')
$$;

create or replace function public.new_ticket_code()
returns text language sql volatile set search_path = public as $$
  select 'TS-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10))
$$;

-- Gives freed places to the waiting list, oldest first; a couple is skipped when only one place is left.
create or replace function public.promote_waitlist(_event_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare _e public.events; _b record; _free int;
begin
  select * into _e from public.events where id = _event_id;
  if _e.id is null or _e.status <> 'published' or _e.starts_at <= now() then return; end if;
  for _b in select * from public.event_bookings where event_id = _event_id and status = 'waitlisted' order by created_at loop
    _free := _e.capacity - public.event_seats_taken(_event_id);
    exit when _free <= 0;
    continue when _b.seats > _free;
    if _e.price_cents = 0 then
      update public.event_bookings set status = 'confirmed', ticket_code = public.new_ticket_code() where id = _b.id;
      perform public.notify(_b.profile_id, 'booking_confirmed', 'event', null, 'event', _event_id, _e.title);
    else
      update public.event_bookings set status = 'awaiting_payment' where id = _b.id;
      perform public.notify(_b.profile_id, 'booking_awaiting_payment', 'event', null, 'event', _event_id, _e.title);
    end if;
  end loop;
end $$;

-- ============ member reads ============
create or replace function public.events_list()
returns table (id uuid, title text, summary text, category text, is_signature boolean, cover_image text, city text, area text,
  starts_at timestamptz, ends_at timestamptz, registration_deadline timestamptz, capacity int, seats_taken int, price_cents int,
  audience text, booking_mode text, status text, is_demo boolean, my_status text, my_booking_id uuid)
language sql stable security definer set search_path = public as $$
  select e.id, e.title, e.summary, e.category, e.is_signature, e.cover_image, e.city, e.area, e.starts_at, e.ends_at, e.registration_deadline,
    e.capacity, public.event_seats_taken(e.id), e.price_cents, e.audience, e.booking_mode, e.status, e.is_demo, b.status, b.id
  from public.events e
  left join public.event_bookings b on b.event_id = e.id and b.profile_id = public.my_entity_id() and b.status not in ('cancelled','declined')
  where auth.uid() is not null
    and (e.status = 'published' or (e.status = 'cancelled' and b.id is not null))
    and coalesce(e.ends_at, e.starts_at + interval '6 hours') > now()
    and (not e.is_demo or public.setting_bool('demo.enabled', true))
  order by e.starts_at
$$;

create or replace function public.event_detail(_event_id uuid)
returns table (id uuid, title text, summary text, description text, category text, is_signature boolean, cover_image text, city text, area text,
  starts_at timestamptz, ends_at timestamptz, registration_deadline timestamptz, capacity int, seats_taken int, price_cents int,
  audience text, booking_mode text, status text, is_demo boolean, requirements text, includes text, cancellation_policy text, organizer_name text,
  my_status text, my_booking_id uuid, my_seats int, ticket_code text, checked_in_at timestamptz, address text, arrival_notes text)
language sql stable security definer set search_path = public as $$
  select e.id, e.title, e.summary, e.description, e.category, e.is_signature, e.cover_image, e.city, e.area, e.starts_at, e.ends_at, e.registration_deadline,
    e.capacity, public.event_seats_taken(e.id), e.price_cents, e.audience, e.booking_mode, e.status, e.is_demo, e.requirements, e.includes,
    e.cancellation_policy, e.organizer_name, b.status, b.id, b.seats,
    case when b.status = 'confirmed' then b.ticket_code end, b.checked_in_at,
    case when b.status = 'confirmed' or public.is_event_manager(auth.uid()) then p.address end,
    case when b.status = 'confirmed' or public.is_event_manager(auth.uid()) then p.arrival_notes end
  from public.events e
  left join public.event_private p on p.event_id = e.id
  left join public.event_bookings b on b.event_id = e.id and b.profile_id = public.my_entity_id() and b.status not in ('cancelled','declined')
  where e.id = _event_id and auth.uid() is not null
    and (e.status = 'published' or b.id is not null or public.is_event_manager(auth.uid()))
    and (not e.is_demo or public.setting_bool('demo.enabled', true))
$$;

create or replace function public.my_bookings()
returns table (booking_id uuid, event_id uuid, title text, cover_image text, city text, starts_at timestamptz, event_status text, is_demo boolean,
  status text, seats int, price_cents int, ticket_code text, checked_in_at timestamptz, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select b.id, e.id, e.title, e.cover_image, e.city, e.starts_at, e.status, e.is_demo, b.status, b.seats, e.price_cents,
    case when b.status = 'confirmed' then b.ticket_code end, b.checked_in_at, b.created_at
  from public.event_bookings b join public.events e on e.id = b.event_id
  where b.profile_id = public.my_entity_id() and (not e.is_demo or public.setting_bool('demo.enabled', true))
  order by e.starts_at desc
$$;

-- ============ member actions ============
create or replace function public.book_event(_event_id uuid, _note text default null)
returns text language plpgsql security definer set search_path = public as $$
declare _me uuid := public.my_entity_id(); _e public.events; _type public.account_type; _seats int; _status text; _clean text := nullif(trim(coalesce(_note, '')), '');
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED'; end if;
  if not public.is_approved(auth.uid()) then raise exception 'NOT_APPROVED'; end if;
  if _clean is not null and char_length(_clean) > 500 then raise exception 'NOTE_TOO_LONG'; end if;
  select * into _e from public.events where id = _event_id for update;
  if _e.id is null or _e.status <> 'published' then raise exception 'EVENT_UNAVAILABLE'; end if;
  if _e.starts_at <= now() or (_e.registration_deadline is not null and _e.registration_deadline < now()) then raise exception 'EVENT_CLOSED'; end if;
  select account_type into _type from public.profiles where id = _me;
  if _e.audience = 'couples' and _type <> 'couple' then raise exception 'EVENT_COUPLES_ONLY'; end if;
  if _e.audience = 'individuals' and _type <> 'individual' then raise exception 'EVENT_INDIVIDUALS_ONLY'; end if;
  _seats := case when _type = 'couple' then 2 else 1 end;
  if exists (select 1 from public.event_bookings where event_id = _event_id and profile_id = _me and status not in ('cancelled','declined')) then
    raise exception 'ALREADY_BOOKED';
  end if;
  _status := case
    when _e.booking_mode = 'approval' then 'applied'
    when public.event_seats_taken(_event_id) + _seats > _e.capacity then 'waitlisted'
    when _e.price_cents = 0 then 'confirmed'
    else 'awaiting_payment' end;
  insert into public.event_bookings (event_id, profile_id, status, seats, note, ticket_code)
    values (_event_id, _me, _status, _seats, _clean, case when _status = 'confirmed' then public.new_ticket_code() end);
  return _status;
end $$;

create or replace function public.cancel_booking(_booking_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare _b public.event_bookings; _starts timestamptz;
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED'; end if;
  select * into _b from public.event_bookings where id = _booking_id and profile_id = public.my_entity_id() for update;
  if _b.id is null or _b.status in ('cancelled','declined') then raise exception 'BOOKING_NOT_FOUND'; end if;
  select starts_at into _starts from public.events where id = _b.event_id;
  if _starts <= now() or _b.checked_in_at is not null then raise exception 'EVENT_CLOSED'; end if;
  update public.event_bookings set status = 'cancelled', ticket_code = null where id = _booking_id;
  perform public.promote_waitlist(_b.event_id);
end $$;

-- ============ events team ============
create or replace function public.admin_events()
returns table (id uuid, title text, summary text, description text, category text, is_signature boolean, cover_image text, city text, area text,
  starts_at timestamptz, ends_at timestamptz, registration_deadline timestamptz, capacity int, price_cents int, audience text, requirements text,
  includes text, cancellation_policy text, organizer_name text, booking_mode text, status text, is_demo boolean, address text, arrival_notes text,
  seats_taken int, applied_count int, waitlist_count int, checked_in_count int)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_event_manager(auth.uid()) then raise exception 'FORBIDDEN'; end if;
  return query
  select e.id, e.title, e.summary, e.description, e.category, e.is_signature, e.cover_image, e.city, e.area, e.starts_at, e.ends_at, e.registration_deadline,
    e.capacity, e.price_cents, e.audience, e.requirements, e.includes, e.cancellation_policy, e.organizer_name, e.booking_mode, e.status, e.is_demo,
    p.address, p.arrival_notes, public.event_seats_taken(e.id),
    (select count(*)::int from public.event_bookings b where b.event_id = e.id and b.status = 'applied'),
    (select count(*)::int from public.event_bookings b where b.event_id = e.id and b.status = 'waitlisted'),
    (select coalesce(sum(b.seats), 0)::int from public.event_bookings b where b.event_id = e.id and b.checked_in_at is not null)
  from public.events e left join public.event_private p on p.event_id = e.id
  order by e.starts_at desc;
end $$;

create or replace function public.admin_save_event(_id uuid, _data jsonb)
returns uuid language plpgsql security definer set search_path = public as $$
declare _event_id uuid := _id; _old public.events; _status text := coalesce(_data ->> 'status', 'draft'); _b record;
begin
  if not public.is_event_manager(auth.uid()) then raise exception 'FORBIDDEN'; end if;
  if nullif(trim(coalesce(_data ->> 'title', '')), '') is null or nullif(trim(coalesce(_data ->> 'city', '')), '') is null
     or nullif(_data ->> 'starts_at', '') is null or nullif(_data ->> 'capacity', '') is null then
    raise exception 'EVENT_INVALID';
  end if;
  if _event_id is null then
    insert into public.events (title, city, starts_at, capacity, category, created_by)
      values (trim(_data ->> 'title'), trim(_data ->> 'city'), (_data ->> 'starts_at')::timestamptz, (_data ->> 'capacity')::int, coalesce(_data ->> 'category', 'curated_social'), auth.uid())
      returning id into _event_id;
  else
    select * into _old from public.events where id = _event_id for update;
    if _old.id is null then raise exception 'EVENT_UNAVAILABLE'; end if;
    if (_data ->> 'capacity')::int < public.event_seats_taken(_event_id) then raise exception 'EVENT_CAPACITY_BELOW_BOOKED'; end if;
  end if;
  update public.events set
    title = trim(_data ->> 'title'), summary = coalesce(_data ->> 'summary', ''), description = coalesce(_data ->> 'description', ''),
    category = coalesce(_data ->> 'category', category), is_signature = coalesce((_data ->> 'is_signature')::boolean, false),
    cover_image = nullif(_data ->> 'cover_image', ''), city = trim(_data ->> 'city'), area = nullif(trim(coalesce(_data ->> 'area', '')), ''),
    starts_at = (_data ->> 'starts_at')::timestamptz, ends_at = nullif(_data ->> 'ends_at', '')::timestamptz,
    registration_deadline = nullif(_data ->> 'registration_deadline', '')::timestamptz,
    capacity = (_data ->> 'capacity')::int, price_cents = coalesce((_data ->> 'price_cents')::int, 0),
    audience = coalesce(_data ->> 'audience', 'everyone'), requirements = nullif(_data ->> 'requirements', ''), includes = nullif(_data ->> 'includes', ''),
    cancellation_policy = nullif(_data ->> 'cancellation_policy', ''), organizer_name = coalesce(nullif(trim(coalesce(_data ->> 'organizer_name', '')), ''), 'TWO STRANGERS'),
    booking_mode = coalesce(_data ->> 'booking_mode', 'instant'), status = _status
  where id = _event_id;
  insert into public.event_private (event_id, address, arrival_notes) values (_event_id, nullif(_data ->> 'address', ''), nullif(_data ->> 'arrival_notes', ''))
    on conflict (event_id) do update set address = excluded.address, arrival_notes = excluded.arrival_notes;
  if _status = 'cancelled' and _old.status is distinct from 'cancelled' then
    for _b in update public.event_bookings set status = 'cancelled', ticket_code = null
              where event_id = _event_id and status in ('applied','waitlisted','awaiting_payment','confirmed') returning profile_id loop
      perform public.notify(_b.profile_id, 'event_cancelled', 'event', null, 'event', _event_id, trim(_data ->> 'title'));
    end loop;
  elsif _status = 'published' then
    perform public.promote_waitlist(_event_id);
  end if;
  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
    values (auth.uid(), case when _id is null then 'event_created' else 'event_updated' end, 'events', _event_id::text, jsonb_build_object('status', _status, 'title', trim(_data ->> 'title')));
  return _event_id;
end $$;

create or replace function public.admin_event_bookings(_event_id uuid)
returns table (id uuid, profile_id uuid, name text, avatar text, account_type public.account_type, is_demo boolean, status text, seats int, note text,
  ticket_code text, checked_in_at timestamptz, created_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_event_manager(auth.uid()) then raise exception 'FORBIDDEN'; end if;
  return query
  select b.id, b.profile_id, public.entity_name(b.profile_id), public.card_avatar(b.profile_id), p.account_type, p.is_demo, b.status, b.seats, b.note,
    b.ticket_code, b.checked_in_at, b.created_at
  from public.event_bookings b join public.profiles p on p.id = b.profile_id
  where b.event_id = _event_id
  order by case b.status when 'applied' then 0 when 'awaiting_payment' then 1 when 'waitlisted' then 2 when 'confirmed' then 3 else 4 end, b.created_at;
end $$;

create or replace function public.admin_decide_booking(_booking_id uuid, _action text)
returns text language plpgsql security definer set search_path = public as $$
declare _b public.event_bookings; _e public.events; _fits boolean; _status text;
begin
  if not public.is_event_manager(auth.uid()) then raise exception 'FORBIDDEN'; end if;
  select * into _b from public.event_bookings where id = _booking_id for update;
  if _b.id is null then raise exception 'BOOKING_NOT_FOUND'; end if;
  select * into _e from public.events where id = _b.event_id for update;
  _fits := public.event_seats_taken(_e.id) + _b.seats <= _e.capacity;
  if _action = 'approve' and _b.status in ('applied','waitlisted') then
    _status := case when not _fits then 'waitlisted' when _e.price_cents = 0 then 'confirmed' else 'awaiting_payment' end;
  elsif _action = 'confirm' and _b.status = 'awaiting_payment' then
    _status := 'confirmed';
  elsif _action = 'confirm' and _b.status in ('applied','waitlisted') then
    if not _fits then raise exception 'EVENT_FULL'; end if;
    _status := 'confirmed';
  elsif _action = 'decline' and _b.status in ('applied','waitlisted','awaiting_payment') then
    _status := 'declined';
  elsif _action = 'cancel' and _b.status = 'confirmed' and _b.checked_in_at is null then
    _status := 'cancelled';
  else
    raise exception 'BOOKING_ACTION_INVALID';
  end if;
  update public.event_bookings set status = _status, decided_by = auth.uid(),
    ticket_code = case when _status = 'confirmed' then coalesce(ticket_code, public.new_ticket_code()) else null end
    where id = _booking_id;
  if _status <> _b.status and _status <> 'waitlisted' then
    perform public.notify(_b.profile_id,
      case _status when 'confirmed' then 'booking_confirmed' when 'awaiting_payment' then 'booking_awaiting_payment' else 'booking_declined' end,
      'event', null, 'event', _e.id, _e.title);
  end if;
  if _status in ('declined','cancelled') then perform public.promote_waitlist(_e.id); end if;
  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
    values (auth.uid(), 'booking_' || _action, 'event_bookings', _booking_id::text, jsonb_build_object('event_id', _e.id, 'from', _b.status, 'to', _status));
  return _status;
end $$;

create or replace function public.admin_check_in(_event_id uuid, _ticket_code text, _undo boolean default false)
returns table (name text, seats int, already boolean) language plpgsql security definer set search_path = public as $$
declare _b public.event_bookings;
begin
  if not public.is_event_manager(auth.uid()) then raise exception 'FORBIDDEN'; end if;
  select * into _b from public.event_bookings where event_id = _event_id and ticket_code = upper(trim(coalesce(_ticket_code, ''))) and status = 'confirmed' for update;
  if _b.id is null then raise exception 'TICKET_NOT_FOUND'; end if;
  if coalesce(_undo, false) then
    update public.event_bookings set checked_in_at = null, checked_in_by = null where id = _b.id;
  elsif _b.checked_in_at is null then
    update public.event_bookings set checked_in_at = now(), checked_in_by = auth.uid() where id = _b.id;
  end if;
  return query select public.entity_name(_b.profile_id), _b.seats, (_b.checked_in_at is not null and not coalesce(_undo, false));
end $$;

do $$
declare _f text;
begin
  foreach _f in array array[
    'public.events_list()','public.event_detail(uuid)','public.my_bookings()','public.book_event(uuid, text)','public.cancel_booking(uuid)',
    'public.admin_events()','public.admin_save_event(uuid, jsonb)','public.admin_event_bookings(uuid)','public.admin_decide_booking(uuid, text)',
    'public.admin_check_in(uuid, text, boolean)'] loop
    execute format('revoke execute on function %s from public, anon', _f);
    execute format('grant execute on function %s to authenticated, service_role', _f);
  end loop;
  foreach _f in array array['public.promote_waitlist(uuid)','public.event_seats_taken(uuid)','public.new_ticket_code()'] loop
    execute format('revoke execute on function %s from public, anon, authenticated', _f);
  end loop;
end $$;

-- ============ demo events (fictional, is_demo = true) ============
with seed (n, title, summary, category, sig, city, area, days, hour, cap, price, audience, mode, includes, address) as (values
  (1, 'Dinner with Strangers', 'Eight guests, one long table, no small talk cards — just a remarkable dinner.', 'private_dinner', true, 'Munich', 'Glockenbach', 9, 19, 8, 9500, 'everyone', 'approval', 'Four-course menu, wine pairing, hosted seating', 'Fictional address: Müllerstraße 12, rear courtyard'),
  (2, 'Golden Hour Cocktails', 'An easy first evening in the club: signature drinks and a small, curious crowd.', 'cocktail_evening', false, 'Vienna', 'Innere Stadt', 5, 18, 24, 3500, 'everyone', 'instant', 'Welcome cocktail, bar bites', 'Fictional address: Bäckerstraße 7, first floor'),
  (3, 'Rooftop Nocturne', 'A late-summer party above the city with a live set and room to talk.', 'exclusive_party', false, 'Berlin', 'Mitte', 16, 20, 60, 4500, 'everyone', 'instant', 'Entry, welcome drink, live music', 'Fictional address: Torstraße 101, rooftop'),
  (4, 'The Secret Table', 'You receive the address on the day. Everything else is a surprise.', 'secret_location', true, 'Bucharest', 'Old Town', 12, 19, 10, 12000, 'everyone', 'approval', 'Tasting menu, pairing, a storyteller host', 'Fictional address: Strada Lipscani 44, ring "Atelier"'),
  (5, 'Slow Morning Retreat', 'Breath work, a long brunch and a walk — a gentle reset in good company.', 'wellness_retreat', false, 'Salzburg', 'Lakeside', 20, 9, 14, 0, 'everyone', 'instant', 'Guided session, brunch', 'Fictional address: Seeweg 3, garden entrance'),
  (6, 'The Weekend Escape', 'Two nights in an alpine chalet with strangers who will not stay strangers.', 'luxury_weekend', true, 'Kitzbühel', 'Alpine chalet', 34, 16, 12, 69000, 'everyone', 'approval', 'Two nights, all meals, guided hike, sauna evening', 'Fictional address: Bergweg 21'),
  (7, 'After Hours at the Gallery', 'A private viewing with the curator, then conversation among the works.', 'cultural', false, 'Zurich', 'Kreis 5', 7, 19, 30, 2500, 'everyone', 'instant', 'Private tour, sparkling reception', 'Fictional address: Limmatstraße 270'),
  (8, 'Six Strangers', 'Six people chosen for what they have in common — and what they do not.', 'curated_social', true, 'Hamburg', 'HafenCity', 14, 19, 6, 8500, 'individuals', 'approval', 'Dinner, curated seating, a parting gift', 'Fictional address: Am Sandtorkai 30'),
  (9, 'Couples Beyond Routine', 'An evening built for couples who want new friends and a new story.', 'couples_experience', true, 'Munich', 'Schwabing', 23, 19, 12, 16000, 'couples', 'approval', 'Dinner for two, cocktail class, photo keepsake', 'Fictional address: Leopoldstraße 58, studio'),
  (10, 'Founders'' Salon', 'A relaxed evening for people who build things. No pitches.', 'networking', false, 'Frankfurt', 'Westend', 11, 18, 40, 0, 'everyone', 'instant', 'Drinks, a short fireside talk', 'Fictional address: Bockenheimer Landstraße 61'),
  (11, 'Sunrise Ridge Walk', 'An early guided hike with breakfast at the summit hut.', 'adventure', false, 'Garmisch', 'Wetterstein', 18, 6, 16, 4000, 'everyone', 'instant', 'Mountain guide, summit breakfast', 'Fictional address: Car park Hausberg, meeting point B'),
  (12, 'Midnight Conversations', 'One room, soft light, questions worth staying up for.', 'curated_social', true, 'Vienna', 'Neubau', 27, 22, 18, 5500, 'everyone', 'instant', 'Late supper, hosted conversation rounds', 'Fictional address: Lindengasse 9, salon')
), ins as (
  insert into public.events (title, summary, description, category, is_signature, cover_image, city, area, starts_at, ends_at, registration_deadline, capacity, price_cents,
    audience, requirements, includes, cancellation_policy, booking_mode, status, is_demo)
  select s.title, s.summary,
    s.summary || E'\n\nThis is a fictional demo experience. It shows how an evening is presented, booked and ticketed in the club.',
    s.category, s.sig, '/demo/events/e' || lpad(s.n::text, 2, '0') || '.jpg', s.city, s.area,
    date_trunc('day', now()) + make_interval(days => s.days, hours => s.hour),
    date_trunc('day', now()) + make_interval(days => s.days, hours => s.hour + 4),
    date_trunc('day', now()) + make_interval(days => s.days - 2),
    s.cap, s.price, s.audience, 'Approved members aged 18 and over. Come curious and on time.', s.includes,
    'Free cancellation until the event starts in this demo.', s.mode, 'published', true
  from seed s returning id, title
)
insert into public.event_private (event_id, address, arrival_notes)
select ins.id, seed.address, 'Demo arrival note: say you are with TWO STRANGERS at the door.' from ins join seed on seed.title = ins.title;