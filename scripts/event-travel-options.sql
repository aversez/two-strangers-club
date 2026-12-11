alter table public.events add column if not exists delayed_address boolean not null default false;
alter table public.events alter column delayed_address set default true;
alter table public.events add column if not exists hotel_stars smallint check (hotel_stars between 3 and 5);
alter table public.event_bookings add column if not exists attendee_visibility text not null default 'hidden' check (attendee_visibility in ('hidden','nickname','profile'));
alter table public.event_bookings add column if not exists attendee_nickname text check (length(attendee_nickname) between 2 and 32);
CREATE OR REPLACE FUNCTION public.event_detail(_event_id uuid)
 RETURNS TABLE(id uuid, title text, summary text, description text, category text, is_signature boolean, cover_image text, city text, area text, starts_at timestamp with time zone, ends_at timestamp with time zone, registration_deadline timestamp with time zone, capacity integer, seats_taken integer, price_cents integer, audience text, booking_mode text, status text, is_demo boolean, requirements text, includes text, cancellation_policy text, organizer_name text, my_status text, my_booking_id uuid, my_seats integer, ticket_code text, checked_in_at timestamp with time zone, address text, arrival_notes text, member_discount_percent integer, my_price_cents integer, early_access_until timestamp with time zone, is_exclusive boolean, plan_lock text, checkin_opens_at timestamp with time zone, checkin_closes_at timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select e.id, e.title, e.summary, e.description, e.category, e.is_signature, e.cover_image, e.city, e.area, e.starts_at, e.ends_at, e.registration_deadline,
    e.capacity, public.event_seats_taken(e.id), e.price_cents, e.audience, e.booking_mode, e.status, e.is_demo, e.requirements, e.includes,
    e.cancellation_policy, e.organizer_name, b.status, b.id, b.seats,
    case when b.status = 'confirmed' then b.ticket_code end, b.checked_in_at,
    case when (b.status = 'confirmed' and (not e.delayed_address or now() >= e.starts_at - interval '168 hours')) or public.is_event_manager(auth.uid()) then p.address end,
    case when (b.status = 'confirmed' and (not e.delayed_address or now() >= e.starts_at - interval '168 hours')) or public.is_event_manager(auth.uid()) then p.arrival_notes end,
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
$function$
;
create or replace function public.club_event_options(_event_id uuid) returns jsonb language sql stable security definer set search_path=public as $$
select jsonb_build_object('stars',e.hotel_stars,'delayed',e.delayed_address,'count',(select coalesce(sum(b.seats),0) from event_bookings b where b.event_id=e.id and b.status='confirmed'),
'mode',coalesce(m.attendee_visibility,'hidden'),'nickname',m.attendee_nickname,'people',coalesce((
select jsonb_agg(jsonb_build_object('name',case when b.attendee_visibility='nickname' then b.attendee_nickname else c.display_name end,'id',case when b.attendee_visibility='profile' then c.id end) order by b.created_at)
from event_bookings b left join lateral member_cards(array[b.profile_id]) c on b.attendee_visibility='profile' and c.id=b.profile_id
where b.event_id=e.id and b.status='confirmed' and not is_blocked_between(my_entity_id(),b.profile_id)
and (b.attendee_visibility='nickname' or (b.attendee_visibility='profile' and c.id is not null))
and is_approved(auth.uid())), '[]'::jsonb))
from events e left join event_bookings m on m.event_id=e.id and m.profile_id=my_entity_id() and m.status not in ('cancelled','declined')
where auth.uid() is not null and e.id=_event_id and (e.status='published' or is_event_manager(auth.uid()) or m.id is not null) and (not e.is_demo or demo_visible())
$$;
create or replace function public.club_event_visibility(_id uuid,_mode text,_nickname text) returns void language plpgsql security definer set search_path=public as $$
begin
if _mode not in ('hidden','nickname','profile') or _mode is null or (_mode='nickname' and length(trim(coalesce(_nickname,''))) not between 2 and 32) then raise exception 'INVALID_INPUT'; end if;
update event_bookings set attendee_visibility=_mode,attendee_nickname=case when _mode='nickname' then trim(_nickname) end where id=_id and profile_id=my_entity_id() and auth.uid() is not null and status='confirmed';
if not found then raise exception 'BOOKING_NOT_FOUND'; end if;
end $$;
create or replace function public.club_event_stars(_id uuid,_stars int) returns void language plpgsql security definer set search_path=public as $$
begin
if not is_event_manager(auth.uid()) or auth.uid() is null then raise exception 'FORBIDDEN'; end if;
update events set hotel_stars=_stars where id=_id;
if not found then raise exception 'EVENT_NOT_FOUND'; end if;
end $$;
revoke all on function public.club_event_options(uuid), public.club_event_visibility(uuid,text,text),public.club_event_stars(uuid,int) from public,anon;
grant execute on function public.club_event_options(uuid), public.club_event_visibility(uuid,text,text),public.club_event_stars(uuid,int) to authenticated;
create or replace function public.club_hotel_offers() returns table(event_id uuid,stars smallint) language sql stable security definer set search_path=public as $$
 select e.id,e.hotel_stars from events e where e.status='published' and e.hotel_stars is not null and auth.uid() is not null and (not e.is_demo or demo_visible())
$$;
revoke all on function public.club_hotel_offers() from public,anon;
grant execute on function public.club_hotel_offers() to authenticated;
create unique index if not exists event_location_notice_unique on public.notifications(profile_id,entity_id) where type='event_location_ready';
create or replace function public.club_notify_event_locations() returns void language sql set search_path=public as $$
insert into notifications(profile_id,type,entity_type,entity_id,preview)
select b.profile_id,'event_location_ready','event',e.id,left(e.title,140)
from events e join event_private p on p.event_id=e.id join event_bookings b on b.event_id=e.id
join profiles m on m.id=b.profile_id
where e.delayed_address and e.status='published' and not e.is_demo and not m.is_demo and b.status='confirmed'
and nullif(trim(p.address),'') is not null and e.starts_at > now() and now() >= e.starts_at - interval '168 hours'
and not exists (select from notification_preferences n where n.profile_id=b.profile_id and n.type='event' and not n.enabled)
on conflict (profile_id,entity_id) where type='event_location_ready' do nothing
$$;
revoke all on function public.club_notify_event_locations() from public,anon,authenticated;

create extension if not exists pg_cron;
select cron.schedule('club-event-location-release','*/5 * * * *','select public.club_notify_event_locations()');
