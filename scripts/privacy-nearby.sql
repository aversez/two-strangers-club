CREATE OR REPLACE FUNCTION public.my_presence_invites()
 RETURNS TABLE(id uuid, direction text, other_profile_id uuid, message text, status text, place_name text, city text, created_at timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select i.id, case when i.to_profile_id = public.my_entity_id() then 'received' else 'sent' end,
    case when i.to_profile_id = public.my_entity_id() then i.from_profile_id else i.to_profile_id end,
    i.message,
    case when i.status = 'pending' and not (c.ended_at is null and c.expires_at > now() and c.open_to_meet) then 'expired' else i.status end,
    case when i.from_profile_id = public.my_entity_id() or c.show_place then c.place_name end,
    case when i.from_profile_id = public.my_entity_id() or c.show_place then c.city end, i.created_at
  from public.presence_invites i join public.presence_checkins c on c.id = i.presence_id
  where auth.uid() is not null
    and (i.to_profile_id = public.my_entity_id() or i.from_profile_id = public.my_entity_id())
    and i.created_at > now() - interval '24 hours'
    and not public.is_blocked_between(i.from_profile_id, i.to_profile_id)
  order by i.created_at desc
$function$
;
CREATE OR REPLACE FUNCTION public.nearby_members()
 RETURNS TABLE(profile_id uuid, place_name text, place_kind text, city text, same_event boolean, expires_at timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select o.profile_id,
    case when o.show_place then o.place_name end,
    case when o.show_place then o.place_kind end, case when o.show_place then o.city end, (o.show_place and o.event_id is not null and o.event_id = m.event_id), o.expires_at
  from public.presence_peers(public.my_entity_id()) x
  join public.presence_checkins o on o.id = x.presence_id
  join public.presence_checkins m on m.id = x.my_presence_id
  where auth.uid() is not null
  order by o.created_at desc
  limit 100
$function$
;
