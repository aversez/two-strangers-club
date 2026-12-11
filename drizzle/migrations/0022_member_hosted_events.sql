-- ===== Member-hosted experiences =====
alter table public.events
  add column host_profile_id uuid references public.profiles(id) on delete set null,
  add column member_hosted boolean not null default false,
  add column moderation_state text not null default 'visible',
  add column moderation_note text;

alter table public.events
  add constraint events_moderation_state_check check (moderation_state in ('visible','removed')),
  add constraint events_moderation_note_check check (moderation_note is null or char_length(moderation_note) <= 500),
  add constraint events_host_only_member_check check (host_profile_id is null or member_hosted),
  add constraint events_member_paid_unpublished_check check (not member_hosted or price_cents = 0 or status <> 'published'),
  add constraint events_member_terms_check check (not member_hosted or status <> 'published' or char_length(trim(coalesce(cancellation_policy, ''))) >= 10),
  add constraint events_removed_unpublished_check check (moderation_state = 'visible' or status <> 'published');

create index events_host_profile_id_idx on public.events (host_profile_id) where host_profile_id is not null;

alter table public.reports add column event_id uuid references public.events(id) on delete set null;
create index reports_event_id_idx on public.reports (event_id) where event_id is not null;

insert into public.platform_settings (key, value, description) values
  ('events.member_commission_bps', 'null'::jsonb, 'Club commission on member-hosted tickets, in basis points of the ticket price before payment-processor fees. null = not set.'),
  ('events.member_max_capacity', '50'::jsonb, 'Largest number of places a member-hosted experience may offer.'),
  ('events.member_max_open_listings', '5'::jsonb, 'Upcoming listings (draft or published) one host may have at a time.')
on conflict (key) do nothing;

update public.membership_plans set entitlements = entitlements || '{"events.host": true}'::jsonb
  where slug in ('premium', 'black', 'couple_premium', 'couple_black');

-- ----- internal helpers -----
create function public.member_event_listed(_event_id uuid)
returns boolean language sql stable security definer set search_path to 'public' as $$
  select not e.member_hosted or (
    e.moderation_state = 'visible' and e.host_profile_id is not null and e.price_cents = 0
    and public.is_approved(e.host_profile_id) and public.entity_has_entitlement(e.host_profile_id, 'events.host')
    and not public.is_blocked_between(public.my_entity_id(), e.host_profile_id))
  from public.events e where e.id = _event_id
$$;

create function public.cancel_event_bookings(_event_id uuid, _title text)
returns void language plpgsql security definer set search_path to 'public' as $$
declare _b record;
begin
  for _b in update public.event_bookings set status = 'cancelled', ticket_code = null
            where event_id = _event_id and status in ('applied','waitlisted','awaiting_payment','confirmed') returning profile_id loop
    perform public.notify(_b.profile_id, 'event_cancelled', 'event', null, 'event', _event_id, _title);
  end loop;
end $$;

create function public.moderate_member_event(_event_id uuid, _remove boolean, _note text)
returns uuid language plpgsql security definer set search_path to 'public' as $$
declare _e public.events;
begin
  select * into _e from public.events where id = _event_id and member_hosted for update;
  if _e.id is null then raise exception 'EVENT_UNAVAILABLE'; end if;
  if _remove then
    update public.events set moderation_state = 'removed', moderation_note = left(nullif(trim(coalesce(_note, '')), ''), 500), status = 'cancelled' where id = _event_id;
    perform public.cancel_event_bookings(_event_id, _e.title);
  elsif _e.moderation_state = 'removed' then
    update public.events set moderation_state = 'visible', moderation_note = null, status = 'draft' where id = _event_id;
  end if;
  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
    values (auth.uid(), case when _remove then 'member_event_removed' else 'member_event_restored' end, 'events', _event_id::text, jsonb_build_object('title', _e.title));
  return _e.host_profile_id;
end $$;

create function public.guard_member_paid_booking()
returns trigger language plpgsql security definer set search_path to 'public' as $$
begin
  if new.status in ('applied','waitlisted','awaiting_payment','confirmed')
     and exists (select 1 from public.events e where e.id = new.event_id and e.member_hosted and e.price_cents > 0) then
    raise exception 'EVENT_PAID_NOT_OPEN';
  end if;
  return new;
end $$;

create trigger event_bookings_member_paid_guard before insert or update of status, event_id on public.event_bookings
  for each row execute function public.guard_member_paid_booking();

create function public.close_hosted_events_on_profile_delete()
returns trigger language plpgsql security definer set search_path to 'public' as $$
declare _e record;
begin
  for _e in select id, title from public.events where host_profile_id = old.id and status <> 'cancelled' loop
    update public.events set status = 'cancelled' where id = _e.id;
    perform public.cancel_event_bookings(_e.id, _e.title);
  end loop;
  update public.events set moderation_state = 'removed', moderation_note = 'Host account deleted' where host_profile_id = old.id;
  return old;
end $$;

create trigger profiles_close_hosted_events before delete on public.profiles
  for each row execute function public.close_hosted_events_on_profile_delete();

-- ----- member reads -----
drop function public.events_list();
create function public.events_list()
returns table(id uuid, title text, summary text, category text, is_signature boolean, cover_image text, city text, area text, starts_at timestamp with time zone, ends_at timestamp with time zone, registration_deadline timestamp with time zone, capacity integer, seats_taken integer, price_cents integer, audience text, booking_mode text, status text, is_demo boolean, my_status text, my_booking_id uuid, member_discount_percent integer, my_price_cents integer, early_access_until timestamp with time zone, is_exclusive boolean, plan_lock text, member_hosted boolean, is_mine boolean)
language sql stable security definer set search_path to 'public' as $$
  select e.id, e.title, e.summary, e.category, e.is_signature, e.cover_image, e.city, e.area, e.starts_at, e.ends_at, e.registration_deadline,
    e.capacity, public.event_seats_taken(e.id), e.price_cents, e.audience, e.booking_mode, e.status, e.is_demo, b.status, b.id,
    e.member_discount_percent, public.booking_unit_price(e.id, public.my_entity_id()), e.early_access_until, e.is_exclusive,
    case when e.is_exclusive and not public.has_entitlement('events.exclusive') then 'exclusive'
         when e.early_access_until > now() and not public.has_entitlement('events.early_access') then 'early_access' end,
    e.member_hosted, coalesce(e.host_profile_id = public.my_entity_id(), false)
  from public.events e
  left join public.event_bookings b on b.event_id = e.id and b.profile_id = public.my_entity_id() and b.status not in ('cancelled','declined')
  where auth.uid() is not null
    and (e.status = 'published' or (e.status = 'cancelled' and b.id is not null))
    and coalesce(e.ends_at, e.starts_at + interval '6 hours') > now()
    and (not e.is_demo or public.demo_visible())
    and (not e.member_hosted or coalesce(e.host_profile_id = public.my_entity_id(), false) or public.member_event_listed(e.id))
  order by e.starts_at
$$;

drop function public.event_detail(uuid);
create function public.event_detail(_event_id uuid)
returns table(id uuid, title text, summary text, description text, category text, is_signature boolean, cover_image text, city text, area text, starts_at timestamp with time zone, ends_at timestamp with time zone, registration_deadline timestamp with time zone, capacity integer, seats_taken integer, price_cents integer, audience text, booking_mode text, status text, is_demo boolean, requirements text, includes text, cancellation_policy text, organizer_name text, my_status text, my_booking_id uuid, my_seats integer, ticket_code text, checked_in_at timestamp with time zone, address text, arrival_notes text, member_discount_percent integer, my_price_cents integer, early_access_until timestamp with time zone, is_exclusive boolean, plan_lock text, checkin_opens_at timestamp with time zone, checkin_closes_at timestamp with time zone, member_hosted boolean, is_mine boolean)
language sql stable security definer set search_path to 'public' as $$
  select e.id, e.title, e.summary, e.description, e.category, e.is_signature, e.cover_image, e.city, e.area, e.starts_at, e.ends_at, e.registration_deadline,
    e.capacity, public.event_seats_taken(e.id), e.price_cents, e.audience, e.booking_mode, e.status, e.is_demo, e.requirements, e.includes,
    e.cancellation_policy, e.organizer_name, b.status, b.id, b.seats,
    case when b.status = 'confirmed' then b.ticket_code end, b.checked_in_at,
    case when (b.status = 'confirmed' and (not e.delayed_address or now() >= e.starts_at - interval '168 hours')) or public.is_event_manager(auth.uid())
              or coalesce(e.host_profile_id = public.my_entity_id(), false) then p.address end,
    case when (b.status = 'confirmed' and (not e.delayed_address or now() >= e.starts_at - interval '168 hours')) or public.is_event_manager(auth.uid())
              or coalesce(e.host_profile_id = public.my_entity_id(), false) then p.arrival_notes end,
    e.member_discount_percent, public.booking_unit_price(e.id, public.my_entity_id()), e.early_access_until, e.is_exclusive,
    case when e.is_exclusive and not public.has_entitlement('events.exclusive') then 'exclusive'
         when e.early_access_until > now() and not public.has_entitlement('events.early_access') then 'early_access' end,
    case when b.status = 'confirmed' and p.checkin_code is not null then e.starts_at - make_interval(mins => e.self_checkin_before_minutes) end,
    case when b.status = 'confirmed' and p.checkin_code is not null then e.starts_at + make_interval(mins => e.self_checkin_after_minutes) end,
    e.member_hosted, coalesce(e.host_profile_id = public.my_entity_id(), false)
  from public.events e
  left join public.event_private p on p.event_id = e.id
  left join public.event_bookings b on b.event_id = e.id and b.profile_id = public.my_entity_id() and b.status not in ('cancelled','declined')
  where e.id = _event_id and auth.uid() is not null
    and (e.status = 'published' or b.id is not null or public.is_event_manager(auth.uid()) or coalesce(e.host_profile_id = public.my_entity_id(), false))
    and (not e.is_demo or public.demo_visible())
    and (not e.member_hosted or coalesce(e.host_profile_id = public.my_entity_id(), false) or public.is_event_manager(auth.uid())
         or b.id is not null or public.member_event_listed(e.id))
$$;

create function public.host_terms()
returns jsonb language sql stable security definer set search_path to 'public' as $$
  select jsonb_build_object(
    'can_host', auth.uid() is not null and public.is_approved(auth.uid()) and public.has_entitlement('events.host'),
    'commission_bps', (select (value #>> '{}')::int from public.platform_settings where key = 'events.member_commission_bps' and jsonb_typeof(value) = 'number'),
    'max_capacity', coalesce((select (value #>> '{}')::int from public.platform_settings where key = 'events.member_max_capacity' and jsonb_typeof(value) = 'number'), 50),
    'max_open_listings', coalesce((select (value #>> '{}')::int from public.platform_settings where key = 'events.member_max_open_listings' and jsonb_typeof(value) = 'number'), 5),
    'paid_bookable', false)
$$;

create function public.my_hosted_events()
returns table(id uuid, title text, summary text, description text, category text, city text, area text, starts_at timestamp with time zone, ends_at timestamp with time zone, registration_deadline timestamp with time zone, capacity integer, price_cents integer, audience text, requirements text, includes text, cancellation_policy text, organizer_name text, status text, moderation_state text, address text, arrival_notes text, seats_taken integer, waitlist_count integer)
language sql stable security definer set search_path to 'public' as $$
  select e.id, e.title, e.summary, e.description, e.category, e.city, e.area, e.starts_at, e.ends_at, e.registration_deadline, e.capacity, e.price_cents,
    e.audience, e.requirements, e.includes, e.cancellation_policy, e.organizer_name, e.status, e.moderation_state, p.address, p.arrival_notes,
    public.event_seats_taken(e.id),
    (select count(*)::int from public.event_bookings b where b.event_id = e.id and b.status = 'waitlisted')
  from public.events e left join public.event_private p on p.event_id = e.id
  where auth.uid() is not null and e.member_hosted and e.host_profile_id = public.my_entity_id()
  order by e.starts_at desc
$$;

-- ----- host writes -----
create function public.host_save_event(_id uuid, _data jsonb)
returns uuid language plpgsql security definer set search_path to 'public' as $$
declare
  _me uuid := public.my_entity_id(); _event_id uuid := _id; _old public.events;
  _title text := trim(coalesce(_data ->> 'title', ''));
  _city text := trim(coalesce(_data ->> 'city', ''));
  _terms text := trim(coalesce(_data ->> 'cancellation_policy', ''));
  _name text; _status text := coalesce(_data ->> 'status', 'draft');
  _starts timestamptz; _ends timestamptz; _deadline timestamptz; _capacity int; _price int;
  _max_capacity int; _max_open int;
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED'; end if;
  if not public.is_approved(auth.uid()) then raise exception 'NOT_APPROVED'; end if;
  if not public.has_entitlement('events.host') then raise exception 'EVENT_HOST_PLAN_REQUIRED'; end if;
  begin
    _starts := nullif(_data ->> 'starts_at', '')::timestamptz;
    _ends := nullif(_data ->> 'ends_at', '')::timestamptz;
    _deadline := nullif(_data ->> 'registration_deadline', '')::timestamptz;
    _capacity := nullif(_data ->> 'capacity', '')::int;
    _price := coalesce(nullif(_data ->> 'price_cents', '')::int, 0);
  exception when others then raise exception 'EVENT_HOST_INVALID';
  end;
  _name := coalesce(nullif(trim(coalesce(_data ->> 'organizer_name', '')), ''), public.entity_name(_me));
  _max_capacity := coalesce((select (value #>> '{}')::int from public.platform_settings where key = 'events.member_max_capacity' and jsonb_typeof(value) = 'number'), 50);
  _max_open := coalesce((select (value #>> '{}')::int from public.platform_settings where key = 'events.member_max_open_listings' and jsonb_typeof(value) = 'number'), 5);
  if char_length(_title) not between 3 and 120 or char_length(_city) not between 1 and 80 or _starts is null or _starts <= now()
     or (_ends is not null and _ends <= _starts) or (_deadline is not null and _deadline > _starts)
     or _capacity is null or _price not between 0 and 1000000 or _status not in ('draft','published')
     or _name is null or char_length(_name) not between 2 and 80
     or char_length(coalesce(_data ->> 'address', '')) > 500 or char_length(coalesce(_data ->> 'arrival_notes', '')) > 500
     or char_length(coalesce(_data ->> 'requirements', '')) > 2000 or char_length(coalesce(_data ->> 'includes', '')) > 2000
     or char_length(_terms) > 2000 then
    raise exception 'EVENT_HOST_INVALID';
  end if;
  if _capacity < 2 or _capacity > _max_capacity then raise exception 'EVENT_CAPACITY_LIMIT'; end if;
  if char_length(_terms) < 10 then raise exception 'EVENT_TERMS_REQUIRED'; end if;
  -- A ticket price makes the listing a proposal: it is stored but cannot be published or booked.
  if _price > 0 then _status := 'draft'; end if;

  perform pg_advisory_xact_lock(hashtext('host_event:' || _me::text));
  if _event_id is null then
    if (select count(*) from public.events where host_profile_id = _me and status in ('draft','published') and starts_at > now()) >= _max_open then
      raise exception 'EVENT_HOST_LIMIT';
    end if;
    insert into public.events (title, city, starts_at, capacity, category, created_by, host_profile_id, member_hosted, status)
      values (_title, _city, _starts, _capacity, 'curated_social', auth.uid(), _me, true, 'draft')
      returning id into _event_id;
  else
    select * into _old from public.events where id = _event_id for update;
    if _old.id is null or not _old.member_hosted or _old.host_profile_id is distinct from _me then raise exception 'EVENT_NOT_YOURS'; end if;
    if _old.moderation_state = 'removed' then raise exception 'EVENT_REMOVED'; end if;
    if _old.status = 'cancelled' or _old.starts_at <= now() then raise exception 'EVENT_UNAVAILABLE'; end if;
    if _capacity < public.event_seats_taken(_event_id) then raise exception 'EVENT_CAPACITY_BELOW_BOOKED'; end if;
    if _price > 0 and exists (select 1 from public.event_bookings where event_id = _event_id and status in ('applied','waitlisted','awaiting_payment','confirmed')) then
      raise exception 'EVENT_HAS_BOOKINGS';
    end if;
  end if;
  begin
    update public.events set
      title = _title, summary = coalesce(_data ->> 'summary', ''), description = coalesce(_data ->> 'description', ''),
      category = coalesce(nullif(_data ->> 'category', ''), 'curated_social'), city = _city, area = nullif(trim(coalesce(_data ->> 'area', '')), ''),
      starts_at = _starts, ends_at = _ends, registration_deadline = _deadline, capacity = _capacity, price_cents = _price,
      audience = coalesce(nullif(_data ->> 'audience', ''), 'everyone'), requirements = nullif(trim(coalesce(_data ->> 'requirements', '')), ''),
      includes = nullif(trim(coalesce(_data ->> 'includes', '')), ''), cancellation_policy = _terms, organizer_name = _name,
      booking_mode = 'instant', status = _status, is_signature = false, is_exclusive = false, member_discount_percent = 0, early_access_until = null,
      cover_image = null, is_demo = false
    where id = _event_id;
  exception when check_violation then raise exception 'EVENT_HOST_INVALID';
  end;
  insert into public.event_private (event_id, address, arrival_notes)
    values (_event_id, nullif(trim(coalesce(_data ->> 'address', '')), ''), nullif(trim(coalesce(_data ->> 'arrival_notes', '')), ''))
    on conflict (event_id) do update set address = excluded.address, arrival_notes = excluded.arrival_notes;
  if _status = 'published' then perform public.promote_waitlist(_event_id); end if;
  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
    values (auth.uid(), case when _id is null then 'member_event_created' else 'member_event_updated' end, 'events', _event_id::text,
            jsonb_build_object('status', _status, 'title', _title, 'price_cents', _price));
  return _event_id;
end $$;

create function public.host_cancel_event(_event_id uuid)
returns void language plpgsql security definer set search_path to 'public' as $$
declare _e public.events;
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED'; end if;
  select * into _e from public.events where id = _event_id for update;
  if _e.id is null or not _e.member_hosted or _e.host_profile_id is distinct from public.my_entity_id() then raise exception 'EVENT_NOT_YOURS'; end if;
  if _e.status = 'cancelled' then raise exception 'EVENT_UNAVAILABLE'; end if;
  update public.events set status = 'cancelled' where id = _event_id;
  perform public.cancel_event_bookings(_event_id, _e.title);
  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
    values (auth.uid(), 'member_event_cancelled', 'events', _event_id::text, jsonb_build_object('title', _e.title));
end $$;

-- ----- booking: member-hosted rules -----
create or replace function public.book_event(_event_id uuid, _note text default null::text)
returns text language plpgsql security definer set search_path to 'public' as $function$
declare _me uuid := public.my_entity_id(); _e public.events; _type public.account_type; _seats int; _status text; _clean text := nullif(trim(coalesce(_note, '')), '');
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED'; end if;
  if not public.is_approved(auth.uid()) then raise exception 'NOT_APPROVED'; end if;
  if _clean is not null and char_length(_clean) > 500 then raise exception 'NOTE_TOO_LONG'; end if;
  select * into _e from public.events where id = _event_id for update;
  if _e.id is null or _e.status <> 'published' then raise exception 'EVENT_UNAVAILABLE'; end if;
  if _e.member_hosted then
    if _e.host_profile_id is not distinct from _me then raise exception 'EVENT_OWN'; end if;
    if _e.price_cents > 0 then raise exception 'EVENT_PAID_NOT_OPEN'; end if;
    if not public.member_event_listed(_event_id) then raise exception 'EVENT_UNAVAILABLE'; end if;
  end if;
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
end $function$;

-- ----- reports and moderation -----
create function public.report_event(_event_id uuid, _reason text, _details text default null)
returns uuid language plpgsql security definer set search_path to 'public' as $$
declare _me uuid := public.my_entity_id(); _e public.events; _id uuid;
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED'; end if;
  if _reason is null or _reason not in ('fake_profile','harassment','inappropriate_content','spam','underage','other') or char_length(coalesce(_details, '')) > 2000 then
    raise exception 'INVALID_INPUT';
  end if;
  select * into _e from public.events where id = _event_id and member_hosted;
  if _e.id is null or _e.host_profile_id is null or _e.host_profile_id = _me
     or not exists (select 1 from public.event_detail(_event_id)) then
    raise exception 'CONTENT_UNAVAILABLE';
  end if;
  select id into _id from public.reports where reporter_profile_id = _me and event_id = _event_id and status in ('open','reviewing') limit 1;
  if _id is not null then return _id; end if;
  insert into public.reports (reporter_profile_id, target_profile_id, reason, details, event_id, content_snapshot)
    values (_me, _e.host_profile_id, _reason, nullif(trim(coalesce(_details, '')), ''), _event_id, left(_e.title || E'\n' || _e.summary, 1000))
    returning id into _id;
  return _id;
end $$;

create or replace function public.moderation_reports()
returns table(id uuid, reporter_name text, target_id uuid, target_name text, reason text, details text, status text, content_kind text, content_snapshot text, content_status text, created_at timestamp with time zone)
language plpgsql stable security definer set search_path to 'public' as $function$
begin
  if not public.is_moderator(auth.uid()) then raise exception 'FORBIDDEN'; end if;
  return query
  select r.id, public.entity_name(r.reporter_profile_id), r.target_profile_id, public.entity_name(r.target_profile_id), r.reason, r.details, r.status,
    case when r.event_id is not null then 'event' when r.post_id is not null then 'post' when r.comment_id is not null then 'comment' when r.message_id is not null then 'message'
         when r.content_snapshot is not null then 'deleted' else 'profile' end,
    r.content_snapshot,
    coalesce((select p.status from public.posts p where p.id = r.post_id), (select c.status from public.comments c where c.id = r.comment_id),
             (select m.status from public.messages m where m.id = r.message_id),
             (select ev.moderation_state from public.events ev where ev.id = r.event_id)),
    r.created_at
  from public.reports r
  order by r.created_at desc
  limit 300;
end $function$;

create or replace function public.moderate_report(_report_id uuid, _action text, _reason text default null::text)
returns void language plpgsql security definer set search_path to 'public' as $function$
declare _r public.reports;
begin
  if not public.is_moderator(auth.uid()) then raise exception 'FORBIDDEN'; end if;
  select * into _r from public.reports where id = _report_id for update;
  if _r.id is null then raise exception 'REPORT_NOT_FOUND'; end if;
  if _action in ('remove_content', 'restore_content') then
    update public.posts set status = case when _action = 'remove_content' then 'removed' else 'visible' end where id = _r.post_id;
    update public.comments set status = case when _action = 'remove_content' then 'removed' else 'visible' end where id = _r.comment_id;
    update public.messages set status = case when _action = 'remove_content' then 'removed' else 'visible' end where id = _r.message_id;
    if _r.event_id is not null then perform public.moderate_member_event(_r.event_id, _action = 'remove_content', _reason); end if;
    update public.reports set status = case when _action = 'remove_content' then 'resolved' else 'reviewing' end, resolved_by = auth.uid() where id = _report_id;
  elsif _action = 'resolve' then
    update public.reports set status = 'resolved', resolved_by = auth.uid() where id = _report_id;
  elsif _action = 'dismiss' then
    update public.reports set status = 'dismissed', resolved_by = auth.uid() where id = _report_id;
  else raise exception 'UNKNOWN_ACTION';
  end if;
  insert into public.moderation_actions (moderator_id, action, report_id, target_profile_id, reason) values (auth.uid(), _action, _report_id, _r.target_profile_id, _reason);
end $function$;

create function public.admin_member_events()
returns table(id uuid, title text, city text, starts_at timestamp with time zone, status text, moderation_state text, moderation_note text, price_cents integer, capacity integer, seats_taken integer, host_profile_id uuid, host_name text, host_has_right boolean, open_reports integer, cancellation_policy text, created_at timestamp with time zone)
language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not (public.is_moderator(auth.uid()) or public.is_event_manager(auth.uid())) then raise exception 'FORBIDDEN'; end if;
  return query
  select e.id, e.title, e.city, e.starts_at, e.status, e.moderation_state, e.moderation_note, e.price_cents, e.capacity, public.event_seats_taken(e.id),
    e.host_profile_id, public.entity_name(e.host_profile_id),
    e.host_profile_id is not null and public.entity_has_entitlement(e.host_profile_id, 'events.host'),
    (select count(*)::int from public.reports r where r.event_id = e.id and r.status in ('open','reviewing')),
    e.cancellation_policy, e.created_at
  from public.events e where e.member_hosted
  order by e.created_at desc limit 500;
end $$;

create function public.admin_moderate_event(_event_id uuid, _action text, _reason text default null)
returns void language plpgsql security definer set search_path to 'public' as $$
declare _host uuid;
begin
  if not (public.is_moderator(auth.uid()) or public.is_event_manager(auth.uid())) then raise exception 'FORBIDDEN'; end if;
  if _action is null or _action not in ('remove', 'restore') then raise exception 'UNKNOWN_ACTION'; end if;
  _host := public.moderate_member_event(_event_id, _action = 'remove', _reason);
  if _action = 'remove' then
    update public.reports set status = 'resolved', resolved_by = auth.uid() where event_id = _event_id and status in ('open','reviewing');
  end if;
  insert into public.moderation_actions (moderator_id, action, target_profile_id, reason)
    values (auth.uid(), _action || '_event', _host, left(nullif(trim(coalesce(_reason, '')), ''), 500));
end $$;

create function public.admin_set_member_event_commission(_bps integer)
returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if not public.is_staff(auth.uid()) then raise exception 'FORBIDDEN'; end if;
  if _bps is not null and _bps not between 0 and 10000 then raise exception 'INVALID_INPUT'; end if;
  update public.platform_settings set value = coalesce(to_jsonb(_bps), 'null'::jsonb) where key = 'events.member_commission_bps';
end $$;

-- ----- plan editor accepts the new right -----
create or replace function public.admin_save_plan(_id uuid, _data jsonb)
returns uuid language plpgsql security definer set search_path to 'public' as $function$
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
                  'events.early_access', 'events.exclusive', 'events.host', 'concierge.requests') or jsonb_typeof(_v) <> 'boolean' then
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
end $function$;

-- ----- who may call what -----
revoke all on function public.member_event_listed(uuid), public.cancel_event_bookings(uuid, text), public.moderate_member_event(uuid, boolean, text),
  public.guard_member_paid_booking(), public.close_hosted_events_on_profile_delete() from public, anon, authenticated;
revoke all on function public.events_list(), public.event_detail(uuid), public.host_terms(), public.my_hosted_events(), public.host_save_event(uuid, jsonb),
  public.host_cancel_event(uuid), public.report_event(uuid, text, text), public.admin_member_events(), public.admin_moderate_event(uuid, text, text),
  public.admin_set_member_event_commission(integer) from public, anon;
grant execute on function public.events_list(), public.event_detail(uuid), public.host_terms(), public.my_hosted_events(), public.host_save_event(uuid, jsonb),
  public.host_cancel_event(uuid), public.report_event(uuid, text, text), public.admin_member_events(), public.admin_moderate_event(uuid, text, text),
  public.admin_set_member_event_commission(integer) to authenticated, service_role;