-- ===================== 1. Plan rights (entitlements) =====================
alter table public.membership_plans add column if not exists entitlements jsonb not null default '{}'::jsonb;
comment on column public.membership_plans.entitlements is 'Rights the plan switches on (key -> true). Safety, privacy, blocking and reporting are never part of this.';

update public.membership_plans set entitlements = case slug
  when 'plus' then '{"discovery.extended": true, "discovery.advanced_filters": true}'::jsonb
  when 'premium' then '{"discovery.extended": true, "discovery.advanced_filters": true, "matching.insights": true, "events.priority_booking": true, "events.discounts": true}'::jsonb
  when 'black' then '{"discovery.extended": true, "discovery.advanced_filters": true, "matching.insights": true, "events.priority_booking": true, "events.discounts": true, "events.early_access": true, "events.exclusive": true, "concierge.requests": true}'::jsonb
  end
where audience = 'individual' and slug in ('plus', 'premium', 'black');

create or replace function public.entity_has_entitlement(_entity uuid, _key text)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select (pl.entitlements ->> _key)::boolean from public.membership_plans pl where pl.id = public.entity_plan_id(_entity)), false)
$$;
revoke all on function public.entity_has_entitlement(uuid, text) from public, anon, authenticated;
grant execute on function public.entity_has_entitlement(uuid, text) to service_role;

create or replace function public.has_entitlement(_key text)
returns boolean language sql stable security definer set search_path = public as $$
  select public.entity_has_entitlement(public.my_entity_id(), _key)
$$;
revoke all on function public.has_entitlement(text) from public, anon;
grant execute on function public.has_entitlement(text) to authenticated, service_role;

-- The rights of the signed-in member's current plan.
create or replace function public.my_entitlements()
returns text[] language sql stable security definer set search_path = public as $$
  select coalesce(array(
    select e.key from public.membership_plans pl, jsonb_each(pl.entitlements) e
    where pl.id = public.entity_plan_id(public.my_entity_id()) and e.value = 'true'::jsonb order by e.key), '{}')
$$;
revoke all on function public.my_entitlements() from public, anon;
grant execute on function public.my_entitlements() to authenticated, service_role;

create or replace function public.admin_save_plan(_id uuid, _data jsonb)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  _plan_id uuid := _id; _old public.membership_plans; _rank int; _k text; _v jsonb;
  _name text := trim(coalesce(_data ->> 'name', ''));
  _monthly int := coalesce((_data ->> 'price_monthly_cents')::int, 0);
  _yearly int := coalesce((_data ->> 'price_yearly_cents')::int, 0);
  _points int := coalesce((_data ->> 'monthly_points')::int, 0);
  _active boolean := coalesce((_data ->> 'is_active')::boolean, false);
  _tagline jsonb := coalesce(_data -> 'tagline', '{}'::jsonb);
  _benefits jsonb := coalesce(_data -> 'benefits', '{}'::jsonb);
  _limits jsonb := coalesce(_data -> 'limits', '{}'::jsonb);
  _rights jsonb := coalesce(_data -> 'entitlements', '{}'::jsonb);
begin
  if not public.is_staff(auth.uid()) then raise exception 'FORBIDDEN'; end if;
  if char_length(_name) not between 2 and 40 or _monthly < 0 or _yearly < 0 or _points < 0
     or jsonb_typeof(_tagline) <> 'object' or jsonb_typeof(_benefits) <> 'object' or jsonb_typeof(_limits) <> 'object' or jsonb_typeof(_rights) <> 'object' then
    raise exception 'PLAN_INVALID';
  end if;
  for _k, _v in select key, value from jsonb_each(_limits) loop
    if _k not in ('connections.daily_request_limit', 'messages.daily_request_limit', 'ai.daily_recommendation_limit') or jsonb_typeof(_v) <> 'number'
       or (_v #>> '{}')::numeric <> trunc((_v #>> '{}')::numeric) or (_v #>> '{}')::numeric not between 0 and 1000 then
      raise exception 'PLAN_INVALID';
    end if;
  end loop;
  for _k, _v in select key, value from jsonb_each(_rights) loop
    if _k not in ('discovery.extended', 'discovery.advanced_filters', 'matching.insights', 'events.priority_booking', 'events.discounts',
                  'events.early_access', 'events.exclusive', 'concierge.requests') or jsonb_typeof(_v) <> 'boolean' then
      raise exception 'PLAN_INVALID';
    end if;
  end loop;
  if _plan_id is null then
    if coalesce(_data ->> 'slug', '') !~ '^[a-z][a-z0-9_]{1,40}$' or coalesce(_data ->> 'audience', '') not in ('individual','couple')
       or coalesce((_data ->> 'tier_rank')::int, 0) not between 1 and 20 then
      raise exception 'PLAN_INVALID';
    end if;
    _rank := (_data ->> 'tier_rank')::int;
  else
    select * into _old from public.membership_plans where id = _plan_id for update;
    if _old.id is null then raise exception 'PLAN_INVALID'; end if;
    _rank := _old.tier_rank;
    if _rank = 0 and (_monthly > 0 or _yearly > 0 or not _active) then raise exception 'PLAN_BASE_LOCKED'; end if;
  end if;
  if _rank > 0 and _active and (_monthly <= 0 or coalesce(jsonb_array_length(case when jsonb_typeof(_benefits -> 'en') = 'array' then _benefits -> 'en' end), 0) = 0) then
    raise exception 'PLAN_INCOMPLETE';
  end if;
  if _plan_id is null then
    begin
      insert into public.membership_plans (slug, name, audience, tier_rank, tagline, benefits, price_monthly_cents, price_yearly_cents, monthly_points, is_active, limits, entitlements)
        values (_data ->> 'slug', _name, (_data ->> 'audience')::public.account_type, _rank, _tagline, _benefits, _monthly, _yearly, _points, _active, _limits, _rights)
        returning id into _plan_id;
    exception when unique_violation then raise exception 'PLAN_DUPLICATE';
    end;
  else
    update public.membership_plans set name = _name, tagline = _tagline, benefits = _benefits, price_monthly_cents = _monthly,
      price_yearly_cents = _yearly, monthly_points = _points, is_active = _active, limits = _limits, entitlements = _rights
    where id = _plan_id;
  end if;
  return _plan_id;
end $$;

-- ===================== 2. Settings =====================
insert into public.platform_settings (key, value, description) values
  ('discovery.base_result_limit', '0'::jsonb, 'Members shown in Discover to plans without extended discovery. 0 = not set: everyone sees all suggestions and extended discovery has no effect yet.'),
  ('presence.enabled', 'true'::jsonb, 'Members may check in at a place and choose to be open to meet members nearby.'),
  ('presence.duration_minutes', '120'::jsonb, 'Minutes after which a check-in at a place ends by itself.'),
  ('presence.daily_checkin_limit', '20'::jsonb, 'Maximum check-ins a member can start in 24 hours.'),
  ('presence.daily_invite_limit', '10'::jsonb, 'Maximum invitations a member can send to members nearby in 24 hours.'),
  ('concierge.max_open_requests', '3'::jsonb, 'Maximum concierge requests a member can have open at the same time.')
on conflict (key) do nothing;

drop policy if exists "Members read client settings" on public.platform_settings;
create policy "Members read client settings" on public.platform_settings for select to authenticated
using (key in (
  'ai.daily_recommendation_limit', 'ai.recommendations_enabled', 'community.daily_post_limit', 'community.max_mentions',
  'connections.daily_request_limit', 'connections.intro_min_length', 'legal.versions', 'matching.min_signals', 'matching.weights',
  'messages.daily_request_limit', 'messages.group_max_members', 'messages.per_minute_limit', 'messages.request_message_limit',
  'messages.requests_enabled', 'messages.voice_max_seconds',
  'discovery.base_result_limit', 'presence.enabled', 'presence.duration_minutes', 'presence.daily_invite_limit', 'concierge.max_open_requests'
));

-- Discover: plans without extended discovery receive a fixed-size, stable selection once the base size is set.
do $do$
declare _def text;
begin
  select pg_get_functiondef('public.member_cards(uuid[])'::regprocedure) into _def;
  if position('discovery.base_result_limit' in _def) = 0 then
    _def := regexp_replace(_def, '\s*\$function\$\s*$',
      E'\n  order by case when _ids is null then md5(b.id::text || b.me::text) end\n'
      || E'  limit case when _ids is null and public.setting_int(''discovery.base_result_limit'', 0) > 0 and not public.has_entitlement(''discovery.extended'')\n'
      || E'             then public.setting_int(''discovery.base_result_limit'', 0) end\n$function$');
    execute _def;
  end if;
end $do$;

-- ===================== 3. Experiences: discount, early access, exclusive, arrival code =====================
alter table public.events
  add column if not exists member_discount_percent int not null default 0 check (member_discount_percent between 0 and 90),
  add column if not exists early_access_until timestamptz,
  add column if not exists is_exclusive boolean not null default false,
  add column if not exists self_checkin_before_minutes int not null default 60 check (self_checkin_before_minutes between 0 and 1440),
  add column if not exists self_checkin_after_minutes int not null default 180 check (self_checkin_after_minutes between 0 and 1440);
alter table public.event_private add column if not exists checkin_code text;

create or replace function public.new_checkin_code()
returns text language sql volatile set search_path = public as $$
  select upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8))
$$;
revoke all on function public.new_checkin_code() from public, anon, authenticated;

-- Price of one place for this member: the event's members' discount applies only to plans with the discount right.
create or replace function public.booking_unit_price(_event_id uuid, _entity uuid)
returns int language sql stable security definer set search_path = public as $$
  select case when e.price_cents > 0 and e.member_discount_percent > 0 and public.entity_has_entitlement(_entity, 'events.discounts')
              then round(e.price_cents * (100 - e.member_discount_percent) / 100.0)::int else e.price_cents end
  from public.events e where e.id = _event_id
$$;
revoke all on function public.booking_unit_price(uuid, uuid) from public, anon, authenticated;

drop function if exists public.events_list();
create function public.events_list()
returns table (id uuid, title text, summary text, category text, is_signature boolean, cover_image text, city text, area text,
  starts_at timestamptz, ends_at timestamptz, registration_deadline timestamptz, capacity int, seats_taken int, price_cents int,
  audience text, booking_mode text, status text, is_demo boolean, my_status text, my_booking_id uuid,
  member_discount_percent int, my_price_cents int, early_access_until timestamptz, is_exclusive boolean, plan_lock text)
language sql stable security definer set search_path = public as $$
  select e.id, e.title, e.summary, e.category, e.is_signature, e.cover_image, e.city, e.area, e.starts_at, e.ends_at, e.registration_deadline,
    e.capacity, public.event_seats_taken(e.id), e.price_cents, e.audience, e.booking_mode, e.status, e.is_demo, b.status, b.id,
    e.member_discount_percent, public.booking_unit_price(e.id, public.my_entity_id()), e.early_access_until, e.is_exclusive,
    case when e.is_exclusive and not public.has_entitlement('events.exclusive') then 'exclusive'
         when e.early_access_until > now() and not public.has_entitlement('events.early_access') then 'early_access' end
  from public.events e
  left join public.event_bookings b on b.event_id = e.id and b.profile_id = public.my_entity_id() and b.status not in ('cancelled','declined')
  where auth.uid() is not null
    and (e.status = 'published' or (e.status = 'cancelled' and b.id is not null))
    and coalesce(e.ends_at, e.starts_at + interval '6 hours') > now()
    and (not e.is_demo or public.demo_visible())
  order by e.starts_at
$$;
revoke all on function public.events_list() from public, anon;
grant execute on function public.events_list() to authenticated, service_role;

drop function if exists public.event_detail(uuid);
create function public.event_detail(_event_id uuid)
returns table (id uuid, title text, summary text, description text, category text, is_signature boolean, cover_image text, city text, area text,
  starts_at timestamptz, ends_at timestamptz, registration_deadline timestamptz, capacity int, seats_taken int, price_cents int,
  audience text, booking_mode text, status text, is_demo boolean, requirements text, includes text, cancellation_policy text, organizer_name text,
  my_status text, my_booking_id uuid, my_seats int, ticket_code text, checked_in_at timestamptz, address text, arrival_notes text,
  member_discount_percent int, my_price_cents int, early_access_until timestamptz, is_exclusive boolean, plan_lock text,
  checkin_opens_at timestamptz, checkin_closes_at timestamptz)
language sql stable security definer set search_path = public as $$
  select e.id, e.title, e.summary, e.description, e.category, e.is_signature, e.cover_image, e.city, e.area, e.starts_at, e.ends_at, e.registration_deadline,
    e.capacity, public.event_seats_taken(e.id), e.price_cents, e.audience, e.booking_mode, e.status, e.is_demo, e.requirements, e.includes,
    e.cancellation_policy, e.organizer_name, b.status, b.id, b.seats,
    case when b.status = 'confirmed' then b.ticket_code end, b.checked_in_at,
    case when b.status = 'confirmed' or public.is_event_manager(auth.uid()) then p.address end,
    case when b.status = 'confirmed' or public.is_event_manager(auth.uid()) then p.arrival_notes end,
    e.member_discount_percent, public.booking_unit_price(e.id, public.my_entity_id()), e.early_access_until, e.is_exclusive,
    case when e.is_exclusive and not public.has_entitlement('events.exclusive') then 'exclusive'
         when e.early_access_until > now() and not public.has_entitlement('events.early_access') then 'early_access' end,
    case when b.status = 'confirmed' and p.checkin_code is not null then e.starts_at - make_interval(mins => e.self_checkin_before_minutes) end,
    case when b.status = 'confirmed' and p.checkin_code is not null then e.starts_at + make_interval(mins => e.self_checkin_after_minutes) end
  from public.events e
  left join public.event_private p on p.event_id = e.id
  left join public.event_bookings b on b.event_id = e.id and b.profile_id = public.my_entity_id() and b.status not in ('cancelled','declined')
  where e.id = _event_id and auth.uid() is not null
    and (e.status = 'published' or b.id is not null or public.is_event_manager(auth.uid()))
    and (not e.is_demo or public.demo_visible())
$$;
revoke all on function public.event_detail(uuid) from public, anon;
grant execute on function public.event_detail(uuid) to authenticated, service_role;

drop function if exists public.admin_events();
create function public.admin_events()
returns table (id uuid, title text, summary text, description text, category text, is_signature boolean, cover_image text, city text, area text,
  starts_at timestamptz, ends_at timestamptz, registration_deadline timestamptz, capacity int, price_cents int, audience text, requirements text,
  includes text, cancellation_policy text, organizer_name text, booking_mode text, status text, is_demo boolean, address text, arrival_notes text,
  seats_taken int, applied_count int, waitlist_count int, checked_in_count int,
  member_discount_percent int, early_access_until timestamptz, is_exclusive boolean, checkin_code text,
  self_checkin_before_minutes int, self_checkin_after_minutes int)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_event_manager(auth.uid()) then raise exception 'FORBIDDEN'; end if;
  return query
  select e.id, e.title, e.summary, e.description, e.category, e.is_signature, e.cover_image, e.city, e.area, e.starts_at, e.ends_at, e.registration_deadline,
    e.capacity, e.price_cents, e.audience, e.requirements, e.includes, e.cancellation_policy, e.organizer_name, e.booking_mode, e.status, e.is_demo,
    p.address, p.arrival_notes, public.event_seats_taken(e.id),
    (select count(*)::int from public.event_bookings b where b.event_id = e.id and b.status = 'applied'),
    (select count(*)::int from public.event_bookings b where b.event_id = e.id and b.status = 'waitlisted'),
    (select coalesce(sum(b.seats), 0)::int from public.event_bookings b where b.event_id = e.id and b.checked_in_at is not null),
    e.member_discount_percent, e.early_access_until, e.is_exclusive, p.checkin_code, e.self_checkin_before_minutes, e.self_checkin_after_minutes
  from public.events e left join public.event_private p on p.event_id = e.id
  order by e.starts_at desc;
end $$;
revoke all on function public.admin_events() from public, anon;
grant execute on function public.admin_events() to authenticated, service_role;

create or replace function public.admin_save_event(_id uuid, _data jsonb)
returns uuid language plpgsql security definer set search_path = public as $$
declare _event_id uuid := _id; _old public.events; _status text := coalesce(_data ->> 'status', 'draft'); _b record;
  _discount int := coalesce(nullif(_data ->> 'member_discount_percent', '')::int, 0);
  _before int := coalesce(nullif(_data ->> 'self_checkin_before_minutes', '')::int, 60);
  _after int := coalesce(nullif(_data ->> 'self_checkin_after_minutes', '')::int, 180);
  _self boolean := coalesce((_data ->> 'self_checkin')::boolean, false);
begin
  if not public.is_event_manager(auth.uid()) then raise exception 'FORBIDDEN'; end if;
  if nullif(trim(coalesce(_data ->> 'title', '')), '') is null or nullif(trim(coalesce(_data ->> 'city', '')), '') is null
     or nullif(_data ->> 'starts_at', '') is null or nullif(_data ->> 'capacity', '') is null
     or _discount not between 0 and 90 or _before not between 0 and 1440 or _after not between 0 and 1440 then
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
    booking_mode = coalesce(_data ->> 'booking_mode', 'instant'), status = _status,
    member_discount_percent = _discount, early_access_until = nullif(_data ->> 'early_access_until', '')::timestamptz,
    is_exclusive = coalesce((_data ->> 'is_exclusive')::boolean, false),
    self_checkin_before_minutes = _before, self_checkin_after_minutes = _after
  where id = _event_id;
  insert into public.event_private (event_id, address, arrival_notes, checkin_code)
    values (_event_id, nullif(_data ->> 'address', ''), nullif(_data ->> 'arrival_notes', ''), case when _self then public.new_checkin_code() end)
    on conflict (event_id) do update set address = excluded.address, arrival_notes = excluded.arrival_notes,
      checkin_code = case when excluded.checkin_code is null then null else coalesce(public.event_private.checkin_code, excluded.checkin_code) end;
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

create or replace function public.admin_new_checkin_code(_event_id uuid)
returns text language plpgsql security definer set search_path = public as $$
declare _code text := public.new_checkin_code();
begin
  if not public.is_event_manager(auth.uid()) then raise exception 'FORBIDDEN'; end if;
  update public.event_private set checkin_code = _code where event_id = _event_id;
  if not found then raise exception 'EVENT_UNAVAILABLE'; end if;
  insert into public.audit_logs (actor_id, action, entity, entity_id, details) values (auth.uid(), 'event_checkin_code_renewed', 'events', _event_id::text, '{}'::jsonb);
  return _code;
end $$;
revoke all on function public.admin_new_checkin_code(uuid) from public, anon;
grant execute on function public.admin_new_checkin_code(uuid) to authenticated, service_role;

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
  if _e.is_exclusive and not public.entity_has_entitlement(_me, 'events.exclusive') then raise exception 'EVENT_PLAN_REQUIRED'; end if;
  if _e.early_access_until is not null and _e.early_access_until > now() and not public.entity_has_entitlement(_me, 'events.early_access') then
    raise exception 'EVENT_EARLY_ACCESS';
  end if;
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

-- Freed places: members whose plan has booking priority first, then oldest first; a couple is skipped when only one place is left.
create or replace function public.promote_waitlist(_event_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare _e public.events; _b record; _free int;
begin
  select * into _e from public.events where id = _event_id;
  if _e.id is null or _e.status <> 'published' or _e.starts_at <= now() then return; end if;
  for _b in select * from public.event_bookings where event_id = _event_id and status = 'waitlisted'
            order by public.entity_has_entitlement(profile_id, 'events.priority_booking') desc, created_at loop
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

create or replace function public.sync_booking_payment()
returns trigger language plpgsql security definer set search_path = public as $$
declare _e public.events; _open uuid; _id uuid; _amount int;
begin
  if tg_op = 'UPDATE' and new.status = old.status then return new; end if;
  select * into _e from public.events where id = new.event_id;
  if _e.id is null or _e.price_cents <= 0 then return new; end if;
  _amount := public.booking_unit_price(_e.id, new.profile_id) * new.seats;
  select id into _open from public.payments where booking_id = new.id and status = 'initiated';
  if new.status = 'awaiting_payment' then
    if _open is null then
      insert into public.payments (profile_id, purpose, booking_id, event_id, description, amount_cents, idempotency_key, is_demo, created_by)
        values (new.profile_id, 'event_booking', new.id, new.event_id, _e.title, _amount,
          'booking:' || new.id || ':' || (select count(*) from public.payments where booking_id = new.id), _e.is_demo, auth.uid())
        returning id into _id;
      insert into public.payment_events (payment_id, from_status, to_status, actor_id) values (_id, null, 'initiated', auth.uid());
    end if;
  elsif new.status = 'confirmed' and tg_op = 'UPDATE' and old.status = 'awaiting_payment' then
    if _open is not null then
      perform public.payment_transition(_open, 'succeeded');
    elsif not exists (select 1 from public.payments where booking_id = new.id and status = 'succeeded') then
      insert into public.payments (profile_id, purpose, booking_id, event_id, description, amount_cents, status, settled_at, idempotency_key, is_demo, created_by)
        values (new.profile_id, 'event_booking', new.id, new.event_id, _e.title, _amount, 'succeeded', now(),
          'booking:' || new.id || ':' || (select count(*) from public.payments where booking_id = new.id), _e.is_demo, auth.uid())
        returning id into _id;
      insert into public.payment_events (payment_id, from_status, to_status, actor_id) values (_id, null, 'succeeded', auth.uid());
    end if;
  elsif new.status in ('cancelled','declined') and _open is not null then
    perform public.payment_transition(_open, 'cancelled');
  end if;
  return new;
end $$;

-- A confirmed guest checks in on arrival with the code shown at the venue, inside the event's time window.
create or replace function public.self_check_in(_event_id uuid, _code text)
returns text language plpgsql security definer set search_path = public as $$
declare _b public.event_bookings; _e public.events; _secret text;
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED'; end if;
  select * into _b from public.event_bookings where event_id = _event_id and profile_id = public.my_entity_id() and status = 'confirmed' for update;
  if _b.id is null then raise exception 'TICKET_NOT_FOUND'; end if;
  select * into _e from public.events where id = _event_id;
  select checkin_code into _secret from public.event_private where event_id = _event_id;
  if _secret is null or _e.status <> 'published' then raise exception 'CHECKIN_UNAVAILABLE'; end if;
  if now() < _e.starts_at - make_interval(mins => _e.self_checkin_before_minutes)
     or now() > _e.starts_at + make_interval(mins => _e.self_checkin_after_minutes) then
    raise exception 'CHECKIN_CLOSED';
  end if;
  if upper(trim(coalesce(_code, ''))) <> _secret then raise exception 'CHECKIN_CODE_INVALID'; end if;
  if _b.checked_in_at is not null then return 'already'; end if;
  update public.event_bookings set checked_in_at = now(), checked_in_by = auth.uid() where id = _b.id;
  return 'checked_in';
end $$;
revoke all on function public.self_check_in(uuid, text) from public, anon;
grant execute on function public.self_check_in(uuid, text) to authenticated, service_role;

-- ===================== 4. Check-in at a place and members nearby =====================
create table public.presence_checkins (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  place_name text not null check (char_length(place_name) between 2 and 80),
  place_kind text not null check (place_kind in ('bar','restaurant','cafe','hotel','club','event','other')),
  city text not null check (char_length(city) between 2 and 80),
  event_id uuid references public.events(id) on delete set null,
  open_to_meet boolean not null default false,
  audience text not null default 'connections' check (audience in ('connections','members')),
  show_place boolean not null default false,
  expires_at timestamptz not null,
  ended_at timestamptz,
  created_at timestamptz not null default now()
);
create index presence_checkins_profile_idx on public.presence_checkins (profile_id, created_at desc);
create index presence_checkins_open_idx on public.presence_checkins (expires_at) where ended_at is null and open_to_meet;
create index presence_checkins_event_idx on public.presence_checkins (event_id);
grant select on public.presence_checkins to authenticated;
grant all on public.presence_checkins to service_role;
alter table public.presence_checkins enable row level security;
create policy "Members read own check-ins" on public.presence_checkins for select to authenticated using (profile_id = public.my_entity_id());

create table public.presence_invites (
  id uuid primary key default gen_random_uuid(),
  presence_id uuid not null references public.presence_checkins(id) on delete cascade,
  from_profile_id uuid not null references public.profiles(id) on delete cascade,
  to_profile_id uuid not null references public.profiles(id) on delete cascade,
  message text check (message is null or char_length(message) <= 200),
  status text not null default 'pending' check (status in ('pending','accepted','declined','expired')),
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  unique (presence_id, to_profile_id)
);
create index presence_invites_from_idx on public.presence_invites (from_profile_id, created_at desc);
create index presence_invites_to_idx on public.presence_invites (to_profile_id, created_at desc);
grant select on public.presence_invites to authenticated;
grant all on public.presence_invites to service_role;
alter table public.presence_invites enable row level security;
create policy "Members read own nearby invitations" on public.presence_invites for select to authenticated
  using (from_profile_id = public.my_entity_id() or to_profile_id = public.my_entity_id());

-- Whether the viewer's own discovery preferences (account type, age range, same country) admit the target.
create or replace function public.discovery_pref_allows(_viewer uuid, _target uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((
    select t.account_type = any(coalesce(d.account_types, array['individual','couple']::public.account_type[]))
       and (tp.date_of_birth is null or extract(year from age(current_date, tp.date_of_birth))::int between coalesce(d.min_age, 18) and coalesce(d.max_age, 99))
       and (not coalesce(d.same_country_only, false) or t.country = v.country)
    from public.profiles v
    join public.profiles t on t.id = _target
    left join public.discovery_preferences d on d.profile_id = v.id
    left join public.profile_private tp on tp.profile_id = t.id
    where v.id = _viewer), false)
$$;
revoke all on function public.discovery_pref_allows(uuid, uuid) from public, anon, authenticated;

-- Other members' open check-ins the given member may see: both open now, same event or same city, each inside the
-- other's chosen audience, no block in either direction, both discovery preferences satisfied.
create or replace function public.presence_peers(_me uuid)
returns table (presence_id uuid, profile_id uuid, my_presence_id uuid)
language sql stable security definer set search_path = public as $$
  select o.id, o.profile_id, m.id
  from public.presence_checkins m
  join public.presence_checkins o on o.profile_id <> m.profile_id
    and o.ended_at is null and o.expires_at > now() and o.open_to_meet
    and ((m.event_id is not null and o.event_id = m.event_id) or lower(trim(o.city)) = lower(trim(m.city)))
  join public.profiles p on p.id = o.profile_id
  join public.member_status ms on ms.profile_id = o.profile_id and ms.status = 'approved'
  where m.profile_id = _me and m.ended_at is null and m.expires_at > now() and m.open_to_meet
    and public.setting_bool('presence.enabled', false)
    and (not p.is_demo or public.demo_visible())
    and not public.is_blocked_between(_me, o.profile_id)
    and (o.audience = 'members' or public.are_connected(_me, o.profile_id))
    and (m.audience = 'members' or public.are_connected(_me, o.profile_id))
    and public.discovery_pref_allows(_me, o.profile_id)
    and public.discovery_pref_allows(o.profile_id, _me)
$$;
revoke all on function public.presence_peers(uuid) from public, anon, authenticated;

create or replace function public.start_presence(_place_name text, _place_kind text, _city text, _event_id uuid default null,
  _open boolean default false, _audience text default 'connections', _show_place boolean default false)
returns uuid language plpgsql security definer set search_path = public as $$
declare _me uuid := public.my_entity_id(); _name text := trim(coalesce(_place_name, '')); _town text := trim(coalesce(_city, ''));
  _kind text := coalesce(_place_kind, 'other'); _e public.events; _id uuid;
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED'; end if;
  if not public.is_approved(auth.uid()) then raise exception 'NOT_APPROVED'; end if;
  if not public.setting_bool('presence.enabled', false) then raise exception 'PRESENCE_DISABLED'; end if;
  if _event_id is not null then
    -- An event check-in uses the event's public title and city, never its address.
    select e.* into _e from public.events e
      join public.event_bookings b on b.event_id = e.id and b.profile_id = _me and b.status = 'confirmed' and b.checked_in_at is not null
      where e.id = _event_id;
    if _e.id is null then raise exception 'PRESENCE_EVENT_INVALID'; end if;
    _name := left(_e.title, 80); _town := left(_e.city, 80); _kind := 'event';
  end if;
  if char_length(_name) not between 2 and 80 or char_length(_town) not between 2 and 80
     or _kind not in ('bar','restaurant','cafe','hotel','club','event','other') or coalesce(_audience, '') not in ('connections','members') then
    raise exception 'PRESENCE_INVALID';
  end if;
  if (select count(*) from public.presence_checkins where profile_id = _me and created_at > now() - interval '24 hours')
     >= public.setting_int('presence.daily_checkin_limit', 20) then
    raise exception 'PRESENCE_LIMIT';
  end if;
  update public.presence_checkins set ended_at = now() where profile_id = _me and ended_at is null;
  update public.presence_invites set status = 'expired', responded_at = now() where from_profile_id = _me and status = 'pending';
  insert into public.presence_checkins (profile_id, place_name, place_kind, city, event_id, open_to_meet, audience, show_place, expires_at)
    values (_me, _name, _kind, _town, _event_id, coalesce(_open, false), _audience, coalesce(_show_place, false),
      now() + make_interval(mins => greatest(15, least(720, public.setting_int('presence.duration_minutes', 120)))))
    returning id into _id;
  return _id;
end $$;
revoke all on function public.start_presence(text, text, text, uuid, boolean, text, boolean) from public, anon;
grant execute on function public.start_presence(text, text, text, uuid, boolean, text, boolean) to authenticated, service_role;

-- Change who can see the running check-in; switching "open" off also withdraws pending invitations.
create or replace function public.set_presence_sharing(_open boolean, _audience text, _show_place boolean)
returns void language plpgsql security definer set search_path = public as $$
declare _me uuid := public.my_entity_id();
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED'; end if;
  if coalesce(_audience, '') not in ('connections','members') then raise exception 'PRESENCE_INVALID'; end if;
  update public.presence_checkins set open_to_meet = coalesce(_open, false), audience = _audience, show_place = coalesce(_show_place, false)
    where profile_id = _me and ended_at is null and expires_at > now();
  if not found then raise exception 'PRESENCE_NOT_ACTIVE'; end if;
  if not coalesce(_open, false) then
    update public.presence_invites set status = 'expired', responded_at = now() where from_profile_id = _me and status = 'pending';
  end if;
end $$;
revoke all on function public.set_presence_sharing(boolean, text, boolean) from public, anon;
grant execute on function public.set_presence_sharing(boolean, text, boolean) to authenticated, service_role;

create or replace function public.stop_presence()
returns void language plpgsql security definer set search_path = public as $$
declare _me uuid := public.my_entity_id();
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED'; end if;
  update public.presence_checkins set ended_at = now() where profile_id = _me and ended_at is null;
  update public.presence_invites set status = 'expired', responded_at = now() where from_profile_id = _me and status = 'pending';
end $$;
revoke all on function public.stop_presence() from public, anon;
grant execute on function public.stop_presence() to authenticated, service_role;

-- Members nearby who are open to meet. The place name is given only when that member chose to show it (or at the same event).
create or replace function public.nearby_members()
returns table (profile_id uuid, place_name text, place_kind text, city text, same_event boolean, expires_at timestamptz)
language sql stable security definer set search_path = public as $$
  select o.profile_id,
    case when o.show_place or (o.event_id is not null and o.event_id = m.event_id) then o.place_name end,
    o.place_kind, o.city, (o.event_id is not null and o.event_id = m.event_id), o.expires_at
  from public.presence_peers(public.my_entity_id()) x
  join public.presence_checkins o on o.id = x.presence_id
  join public.presence_checkins m on m.id = x.my_presence_id
  where auth.uid() is not null
  order by o.created_at desc
  limit 100
$$;
revoke all on function public.nearby_members() from public, anon;
grant execute on function public.nearby_members() to authenticated, service_role;

create or replace function public.send_presence_invite(_to uuid, _message text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare _me uuid := public.my_entity_id(); _mine uuid; _clean text := nullif(trim(coalesce(_message, '')), ''); _id uuid;
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED'; end if;
  if not public.is_approved(auth.uid()) then raise exception 'NOT_APPROVED'; end if;
  if _clean is not null and char_length(_clean) > 200 then raise exception 'PRESENCE_INVALID'; end if;
  select x.my_presence_id into _mine from public.presence_peers(_me) x where x.profile_id = _to limit 1;
  if _mine is null then raise exception 'PRESENCE_MEMBER_UNAVAILABLE'; end if;
  if exists (select 1 from public.presence_invites i where i.status = 'pending'
             and ((i.from_profile_id = _me and i.to_profile_id = _to) or (i.from_profile_id = _to and i.to_profile_id = _me)))
     or exists (select 1 from public.presence_invites i where i.presence_id = _mine and i.to_profile_id = _to) then
    raise exception 'PRESENCE_INVITE_EXISTS';
  end if;
  if (select count(*) from public.presence_invites where from_profile_id = _me and created_at > now() - interval '24 hours')
     >= public.setting_int('presence.daily_invite_limit', 10) then
    raise exception 'PRESENCE_INVITE_LIMIT';
  end if;
  insert into public.presence_invites (presence_id, from_profile_id, to_profile_id, message) values (_mine, _me, _to, _clean) returning id into _id;
  perform public.notify(_to, 'presence_invite', 'presence', _me, 'presence', _id, null);
  return _id;
end $$;
revoke all on function public.send_presence_invite(uuid, text) from public, anon;
grant execute on function public.send_presence_invite(uuid, text) to authenticated, service_role;

create or replace function public.respond_presence_invite(_invite_id uuid, _accept boolean)
returns void language plpgsql security definer set search_path = public as $$
declare _me uuid := public.my_entity_id(); _i public.presence_invites;
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED'; end if;
  select * into _i from public.presence_invites where id = _invite_id and to_profile_id = _me for update;
  if _i.id is null or _i.status <> 'pending' then raise exception 'PRESENCE_INVITE_UNAVAILABLE'; end if;
  if coalesce(_accept, false) then
    if public.is_blocked_between(_me, _i.from_profile_id)
       or not exists (select 1 from public.presence_checkins c where c.id = _i.presence_id and c.ended_at is null and c.expires_at > now() and c.open_to_meet) then
      update public.presence_invites set status = 'expired', responded_at = now() where id = _invite_id;
      raise exception 'PRESENCE_INVITE_UNAVAILABLE';
    end if;
    update public.presence_invites set status = 'accepted', responded_at = now() where id = _invite_id;
    perform public.notify(_i.from_profile_id, 'presence_invite_accepted', 'presence', _me, 'presence', _invite_id, null);
  else
    update public.presence_invites set status = 'declined', responded_at = now() where id = _invite_id;
  end if;
end $$;
revoke all on function public.respond_presence_invite(uuid, boolean) from public, anon;
grant execute on function public.respond_presence_invite(uuid, boolean) to authenticated, service_role;

-- Invitations of the last 24 hours, in both directions. A pending one counts as expired once the sender's check-in ended.
create or replace function public.my_presence_invites()
returns table (id uuid, direction text, other_profile_id uuid, message text, status text, place_name text, city text, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select i.id, case when i.to_profile_id = public.my_entity_id() then 'received' else 'sent' end,
    case when i.to_profile_id = public.my_entity_id() then i.from_profile_id else i.to_profile_id end,
    i.message,
    case when i.status = 'pending' and not (c.ended_at is null and c.expires_at > now() and c.open_to_meet) then 'expired' else i.status end,
    case when i.from_profile_id = public.my_entity_id() or c.show_place or i.status = 'accepted' then c.place_name end,
    c.city, i.created_at
  from public.presence_invites i join public.presence_checkins c on c.id = i.presence_id
  where auth.uid() is not null
    and (i.to_profile_id = public.my_entity_id() or i.from_profile_id = public.my_entity_id())
    and i.created_at > now() - interval '24 hours'
    and not public.is_blocked_between(i.from_profile_id, i.to_profile_id)
  order by i.created_at desc
$$;
revoke all on function public.my_presence_invites() from public, anon;
grant execute on function public.my_presence_invites() to authenticated, service_role;

alter table public.notification_preferences drop constraint if exists notification_preferences_type_check;
alter table public.notification_preferences add constraint notification_preferences_type_check
  check (type in ('connection_request','connection_accepted','message','post_reaction','post_comment','mention','follow','event','membership','presence'));

-- ===================== 5. Concierge requests =====================
create table public.concierge_requests (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  subject text not null check (char_length(subject) between 3 and 120),
  details text not null check (char_length(details) between 10 and 2000),
  status text not null default 'open' check (status in ('open','in_progress','answered','closed')),
  staff_reply text check (staff_reply is null or char_length(staff_reply) <= 2000),
  handled_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index concierge_requests_profile_idx on public.concierge_requests (profile_id, created_at desc);
create index concierge_requests_status_idx on public.concierge_requests (status, created_at desc);
grant select on public.concierge_requests to authenticated;
grant all on public.concierge_requests to service_role;
alter table public.concierge_requests enable row level security;
create policy "Members read own concierge requests" on public.concierge_requests for select to authenticated using (profile_id = public.my_entity_id());
create policy "Staff read concierge requests" on public.concierge_requests for select to authenticated using (public.is_staff(auth.uid()));
create trigger concierge_requests_updated before update on public.concierge_requests for each row execute function public.set_updated_at();

create or replace function public.submit_concierge_request(_subject text, _details text)
returns uuid language plpgsql security definer set search_path = public as $$
declare _me uuid := public.my_entity_id(); _s text := trim(coalesce(_subject, '')); _d text := trim(coalesce(_details, '')); _id uuid;
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED'; end if;
  if not public.is_approved(auth.uid()) then raise exception 'NOT_APPROVED'; end if;
  if not public.entity_has_entitlement(_me, 'concierge.requests') then raise exception 'PLAN_REQUIRED'; end if;
  if char_length(_s) not between 3 and 120 or char_length(_d) not between 10 and 2000 then raise exception 'CONCIERGE_INVALID'; end if;
  if (select count(*) from public.concierge_requests where profile_id = _me and status in ('open','in_progress'))
     >= public.setting_int('concierge.max_open_requests', 3) then
    raise exception 'CONCIERGE_LIMIT';
  end if;
  insert into public.concierge_requests (profile_id, subject, details) values (_me, _s, _d) returning id into _id;
  return _id;
end $$;
revoke all on function public.submit_concierge_request(text, text) from public, anon;
grant execute on function public.submit_concierge_request(text, text) to authenticated, service_role;

create or replace function public.admin_concierge_requests()
returns table (id uuid, profile_id uuid, member_name text, subject text, details text, status text, staff_reply text, created_at timestamptz, updated_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_staff(auth.uid()) then raise exception 'FORBIDDEN'; end if;
  return query select r.id, r.profile_id, public.entity_name(r.profile_id), r.subject, r.details, r.status, r.staff_reply, r.created_at, r.updated_at
    from public.concierge_requests r order by (r.status in ('open','in_progress')) desc, r.created_at desc limit 300;
end $$;
revoke all on function public.admin_concierge_requests() from public, anon;
grant execute on function public.admin_concierge_requests() to authenticated, service_role;

create or replace function public.admin_answer_concierge(_id uuid, _status text, _reply text)
returns void language plpgsql security definer set search_path = public as $$
declare _r public.concierge_requests; _text text := nullif(trim(coalesce(_reply, '')), '');
begin
  if not public.is_staff(auth.uid()) then raise exception 'FORBIDDEN'; end if;
  if coalesce(_status, '') not in ('open','in_progress','answered','closed') or (_text is not null and char_length(_text) > 2000) then raise exception 'CONCIERGE_INVALID'; end if;
  select * into _r from public.concierge_requests where id = _id for update;
  if _r.id is null then raise exception 'CONCIERGE_INVALID'; end if;
  update public.concierge_requests set status = _status, staff_reply = _text, handled_by = auth.uid() where id = _id;
  if _status <> _r.status or _text is distinct from _r.staff_reply then
    perform public.notify(_r.profile_id, 'concierge_update', 'membership', null, 'membership', null, _r.subject);
  end if;
  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
    values (auth.uid(), 'concierge_updated', 'concierge_requests', _id::text, jsonb_build_object('from', _r.status, 'to', _status));
end $$;
revoke all on function public.admin_answer_concierge(uuid, text, text) from public, anon;
grant execute on function public.admin_answer_concierge(uuid, text, text) to authenticated, service_role;

-- ===================== 6. Personal data export covers the new records =====================
create or replace function public.export_my_data()
returns jsonb language plpgsql security definer set search_path = public as $$
declare _uid uuid := auth.uid(); _ids uuid[]; _out jsonb; _r record; _rows jsonb;
begin
  if _uid is null then raise exception 'NOT_AUTHENTICATED'; end if;
  _ids := array[_uid, public.my_entity_id()];
  _out := jsonb_build_object('exported_at', now(), 'account_id', _uid);
  for _r in select * from (values
    ('profiles','id'), ('profile_private','profile_id'), ('member_status','profile_id'), ('discovery_preferences','profile_id'),
    ('couples','primary_profile_id'), ('couples','partner_profile_id'), ('user_roles','user_id'), ('verification_requests','profile_id'),
    ('consent_records','profile_id'), ('notification_preferences','profile_id'), ('notifications','profile_id'),
    ('connection_requests','from_profile_id'), ('connection_requests','to_profile_id'), ('connections','profile_a'), ('connections','profile_b'),
    ('profile_interactions','actor_profile_id'), ('blocks','blocker_profile_id'), ('reports','reporter_profile_id'),
    ('follows','follower_profile_id'), ('follows','followed_profile_id'), ('community_memberships','profile_id'),
    ('posts','author_profile_id'), ('comments','author_profile_id'), ('post_reactions','profile_id'), ('saved_posts','profile_id'), ('poll_votes','profile_id'),
    ('conversation_participants','profile_id'), ('messages','sender_profile_id'), ('message_reactions','profile_id'),
    ('event_bookings','profile_id'), ('subscriptions','profile_id'), ('payments','profile_id'), ('push_tokens','profile_id'),
    ('recommendation_briefs','profile_id'),
    ('presence_checkins','profile_id'), ('presence_invites','from_profile_id'), ('presence_invites','to_profile_id'), ('concierge_requests','profile_id')
  ) t(tbl, col) loop
    -- device registration secrets are never exported
    execute format('select coalesce(jsonb_agg(to_jsonb(t) - ''token''), ''[]''::jsonb) from public.%I t where t.%I = any($1)', _r.tbl, _r.col)
      using _ids into _rows;
    _out := _out || jsonb_build_object(_r.tbl || '.' || _r.col, _rows);
  end loop;
  insert into public.audit_logs (actor_id, action, entity, entity_id, details) values (_uid, 'data_exported', 'profiles', _uid::text, '{}'::jsonb);
  return _out;
end $$;