insert into public.platform_settings (key, value, description) values
  ('messages.requests_enabled', 'true', 'When on, members can send a message request to members they are not connected with.'),
  ('messages.daily_request_limit', '5', 'Maximum message requests a member can send in 24 hours.'),
  ('messages.request_message_limit', '1', 'Messages a member can send before a message request is accepted.')
on conflict (key) do nothing;

alter table public.profiles add column allow_message_requests boolean not null default true;
grant update (allow_message_requests) on public.profiles to authenticated;

alter table public.conversations add column request_status text not null default 'none' check (request_status in ('none','pending','accepted','declined'));
alter table public.conversations add column requested_by uuid references public.profiles(id) on delete cascade;
create index conversations_requested_by_idx on public.conversations (requested_by, created_at desc);

alter table public.messages add column image_path text;
alter table public.messages drop constraint if exists messages_body_check;
alter table public.messages add constraint messages_body_or_photo check (char_length(body) <= 4000 and (char_length(body) >= 1 or image_path is not null));
grant insert (image_path) on public.messages to authenticated;

-- ============ REACTIONS ============
create table public.message_reactions (
  message_id uuid not null references public.messages(id) on delete cascade,
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  kind text check (kind in ('heart','thumbs_up','laugh','wow','thanks')),
  updated_at timestamptz not null default now(),
  primary key (message_id, profile_id)
);
create index message_reactions_conversation_idx on public.message_reactions (conversation_id);
create index message_reactions_profile_idx on public.message_reactions (profile_id);
grant select, insert, update on public.message_reactions to authenticated;
grant all on public.message_reactions to service_role;
alter table public.message_reactions enable row level security;
create policy "Participants read message reactions" on public.message_reactions for select to authenticated using (public.is_participant(conversation_id));
create policy "Participants react to messages" on public.message_reactions for insert to authenticated
  with check (profile_id = public.my_entity_id() and public.is_participant(conversation_id) and public.is_approved(auth.uid())
    and exists (select 1 from public.messages m where m.id = message_reactions.message_id and m.conversation_id = message_reactions.conversation_id and m.status = 'visible'));
create policy "Participants change own message reactions" on public.message_reactions for update to authenticated
  using (profile_id = public.my_entity_id() and public.is_participant(conversation_id))
  with check (profile_id = public.my_entity_id() and public.is_participant(conversation_id)
    and exists (select 1 from public.messages m where m.id = message_reactions.message_id and m.conversation_id = message_reactions.conversation_id and m.status = 'visible'));
alter publication supabase_realtime add table public.message_reactions;

-- ============ MESSAGE RULES ============
create or replace function public.enforce_message_rules() returns trigger language plpgsql security definer set search_path = public as $$
declare _c public.conversations; _other uuid;
begin
  select * into _c from public.conversations where id = new.conversation_id;
  if new.image_path is not null and auth.uid() is not null
     and new.image_path not like new.conversation_id::text || '/' || auth.uid()::text || '/%' then
    raise exception 'PHOTO_INVALID';
  end if;
  if _c.kind = 'direct' then
    select profile_id into _other from public.conversation_participants where conversation_id = new.conversation_id and profile_id <> new.sender_profile_id limit 1;
    if _other is null or public.is_blocked_between(new.sender_profile_id, _other) then raise exception 'MEMBER_UNAVAILABLE'; end if;
    if not public.are_connected(new.sender_profile_id, _other) and _c.request_status <> 'accepted' then
      if _c.request_status in ('pending','declined') and _c.requested_by = new.sender_profile_id then
        if new.image_path is not null then raise exception 'MESSAGE_REQUEST_TEXT_ONLY'; end if;
        if (select count(*) from public.messages where conversation_id = new.conversation_id and sender_profile_id = new.sender_profile_id)
           >= public.setting_int('messages.request_message_limit', 1) then
          raise exception 'MESSAGE_REQUEST_WAITING';
        end if;
      elsif _c.request_status = 'pending' then
        raise exception 'MESSAGE_REQUEST_UNANSWERED';
      else
        raise exception 'NOT_CONNECTED';
      end if;
    end if;
  end if;
  if (select count(*) from public.messages where sender_profile_id = new.sender_profile_id and created_at > now() - interval '1 minute')
     >= public.setting_int('messages.per_minute_limit', 30) then
    raise exception 'MESSAGE_RATE_LIMIT';
  end if;
  return new;
end $$;

create or replace function public.start_conversation(_other uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare _me uuid := public.my_entity_id(); _id uuid; _connected boolean;
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED'; end if;
  if not public.is_approved(auth.uid()) then raise exception 'NOT_APPROVED'; end if;
  if _other = _me or public.is_blocked_between(_me, _other) then raise exception 'MEMBER_UNAVAILABLE'; end if;
  select c.id into _id from public.conversations c
    where c.kind = 'direct'
      and exists (select 1 from public.conversation_participants p where p.conversation_id = c.id and p.profile_id = _me)
      and exists (select 1 from public.conversation_participants p where p.conversation_id = c.id and p.profile_id = _other)
    limit 1;
  if _id is not null then return _id; end if;
  _connected := public.are_connected(_me, _other);
  if not _connected then
    if not public.setting_bool('messages.requests_enabled', true) then raise exception 'NOT_CONNECTED'; end if;
    if not exists (select 1 from public.member_cards(array[_other])) then raise exception 'MEMBER_UNAVAILABLE'; end if;
    if not coalesce((select p.allow_message_requests from public.profiles p where p.id = _other), false) then raise exception 'MESSAGE_REQUESTS_OFF'; end if;
    if (select count(*) from public.conversations c where c.requested_by = _me and c.created_at > now() - interval '24 hours')
       >= public.setting_int('messages.daily_request_limit', 5) then
      raise exception 'DAILY_MESSAGE_REQUEST_LIMIT';
    end if;
  end if;
  insert into public.conversations (kind, created_by, request_status, requested_by)
    values ('direct', auth.uid(), case when _connected then 'none' else 'pending' end, case when _connected then null else _me end)
    returning id into _id;
  insert into public.conversation_participants (conversation_id, profile_id) values (_id, _me), (_id, _other);
  return _id;
end $$;

create or replace function public.respond_message_request(_conversation_id uuid, _accept boolean)
returns void language plpgsql security definer set search_path = public as $$
declare _me uuid := public.my_entity_id(); _c public.conversations;
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED'; end if;
  if not public.is_approved(auth.uid()) then raise exception 'NOT_APPROVED'; end if;
  select * into _c from public.conversations where id = _conversation_id for update;
  if _c.id is null or not public.is_participant(_conversation_id) or _c.requested_by = _me or _c.request_status <> 'pending' then
    raise exception 'MESSAGE_REQUEST_CLOSED';
  end if;
  update public.conversations set request_status = case when _accept then 'accepted' else 'declined' end where id = _conversation_id;
  if _accept then
    perform public.notify(_c.requested_by, 'message_request_accepted', 'message', _me, 'conversation', _conversation_id, null);
  end if;
end $$;
revoke execute on function public.respond_message_request(uuid, boolean) from public, anon;
grant execute on function public.respond_message_request(uuid, boolean) to authenticated, service_role;

create or replace function public.notify_message() returns trigger language plpgsql security definer set search_path = public as $$
declare _p record; _pending boolean;
begin
  select request_status = 'pending' into _pending from public.conversations where id = new.conversation_id;
  -- a declined request stays silent for the recipient
  if exists (select 1 from public.conversations where id = new.conversation_id and request_status = 'declined') then return new; end if;
  for _p in select profile_id from public.conversation_participants where conversation_id = new.conversation_id and profile_id <> new.sender_profile_id loop
    perform public.notify(_p.profile_id, case when _pending then 'message_request' else 'message' end, 'message', new.sender_profile_id, 'conversation', new.conversation_id, nullif(new.body, ''));
  end loop;
  return new;
end $$;

drop function public.my_conversations();
create function public.my_conversations()
returns table (id uuid, other_id uuid, other_name text, other_avatar text, other_is_demo boolean, last_message text, last_has_photo boolean, last_message_at timestamptz,
  last_sender_id uuid, unread_count int, other_last_read_at timestamptz, other_typing_at timestamptz, created_at timestamptz, request_status text, requested_by_me boolean)
language sql stable security definer set search_path = public as $$
  select c.id, o.profile_id, public.entity_name(o.profile_id), public.card_avatar(op.id), op.is_demo,
    lm.body, lm.image_path is not null, c.last_message_at, lm.sender_profile_id,
    (select count(*)::int from public.messages m where m.conversation_id = c.id and m.status = 'visible' and m.sender_profile_id <> me.profile_id
        and (me.last_read_at is null or m.created_at > me.last_read_at)),
    o.last_read_at, o.typing_at, c.created_at,
    case when c.request_status = 'declined' then 'pending' else c.request_status end,
    coalesce(c.requested_by = me.profile_id, false)
  from public.conversation_participants me
  join public.conversations c on c.id = me.conversation_id
  join public.conversation_participants o on o.conversation_id = c.id and o.profile_id <> me.profile_id
  join public.profiles op on op.id = o.profile_id
  left join lateral (select m.body, m.image_path, m.sender_profile_id from public.messages m where m.conversation_id = c.id and m.status = 'visible' order by m.created_at desc limit 1) lm on true
  where me.profile_id = public.my_entity_id() and c.kind = 'direct'
    and not public.is_blocked_between(me.profile_id, o.profile_id)
    and not (c.request_status = 'declined' and c.requested_by is distinct from me.profile_id)
    and not (c.request_status = 'pending' and c.requested_by is distinct from me.profile_id and lm.sender_profile_id is null)
  order by coalesce(c.last_message_at, c.created_at) desc
$$;
revoke execute on function public.my_conversations() from public, anon;
grant execute on function public.my_conversations() to authenticated, service_role;

-- ============ CHAT PHOTO STORAGE ============
create or replace function public.can_access_chat_media(_name text)
returns boolean language plpgsql stable security definer set search_path = public as $$
declare _conversation uuid;
begin
  begin
    _conversation := (storage.foldername(_name))[1]::uuid;
  exception when others then
    return false;
  end;
  return public.is_participant(_conversation);
end $$;
revoke execute on function public.can_access_chat_media(text) from public, anon;
grant execute on function public.can_access_chat_media(text) to authenticated, service_role;

create policy "Participants upload chat photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'chat-media' and public.can_access_chat_media(name) and (storage.foldername(name))[2] = auth.uid()::text and public.is_approved(auth.uid()));
create policy "Participants view chat photos" on storage.objects for select to authenticated
  using (bucket_id = 'chat-media' and public.can_access_chat_media(name));
create policy "Members delete own chat photos" on storage.objects for delete to authenticated
  using (bucket_id = 'chat-media' and (storage.foldername(name))[2] = auth.uid()::text);