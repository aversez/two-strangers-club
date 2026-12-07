insert into public.platform_settings (key, value, description) values
  ('messages.group_max_members', '12', 'Maximum members in a group conversation, including its creator.'),
  ('messages.voice_max_seconds', '120', 'Maximum length of a voice message in seconds.'),
  ('community.max_mentions', '10', 'Maximum members that can be mentioned in one post or comment.')
on conflict (key) do nothing;

-- ============ VOICE MESSAGES ============
alter table public.messages add column audio_path text;
alter table public.messages add column audio_seconds int check (audio_seconds is null or audio_seconds between 1 and 3600);
alter table public.messages drop constraint if exists messages_body_or_photo;
alter table public.messages add constraint messages_has_content check (char_length(body) <= 4000 and (char_length(body) >= 1 or image_path is not null or audio_path is not null));
grant insert (audio_path, audio_seconds) on public.messages to authenticated;

alter table public.conversations add column owner_profile_id uuid references public.profiles(id) on delete set null;
create index conversations_owner_idx on public.conversations (owner_profile_id);

create or replace function public.enforce_message_rules() returns trigger language plpgsql security definer set search_path = public as $$
declare _c public.conversations; _other uuid; _prefix text;
begin
  select * into _c from public.conversations where id = new.conversation_id;
  if auth.uid() is not null then
    _prefix := new.conversation_id::text || '/' || auth.uid()::text || '/%';
    if new.image_path is not null and new.image_path not like _prefix then raise exception 'PHOTO_INVALID'; end if;
    if new.audio_path is not null and (new.audio_path not like _prefix or new.audio_seconds is null
       or new.audio_seconds > public.setting_int('messages.voice_max_seconds', 120)) then
      raise exception 'VOICE_INVALID';
    end if;
  end if;
  if _c.kind = 'direct' then
    select profile_id into _other from public.conversation_participants where conversation_id = new.conversation_id and profile_id <> new.sender_profile_id limit 1;
    if _other is null or public.is_blocked_between(new.sender_profile_id, _other) then raise exception 'MEMBER_UNAVAILABLE'; end if;
    if not public.are_connected(new.sender_profile_id, _other) and _c.request_status <> 'accepted' then
      if _c.request_status in ('pending','declined') and _c.requested_by = new.sender_profile_id then
        if new.image_path is not null or new.audio_path is not null then raise exception 'MESSAGE_REQUEST_TEXT_ONLY'; end if;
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

-- ============ GROUP CHATS ============
create or replace function public.create_group_conversation(_title text, _members uuid[])
returns uuid language plpgsql security definer set search_path = public as $$
declare _me uuid := public.my_entity_id(); _id uuid; _ids uuid[]; _clean text := trim(coalesce(_title, '')); _m uuid;
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED'; end if;
  if not public.is_approved(auth.uid()) then raise exception 'NOT_APPROVED'; end if;
  if char_length(_clean) not between 1 and 60 then raise exception 'GROUP_TITLE_INVALID'; end if;
  select array_agg(distinct m) into _ids from unnest(coalesce(_members, '{}'::uuid[])) m where m <> _me;
  if coalesce(array_length(_ids, 1), 0) < 2 then raise exception 'GROUP_TOO_SMALL'; end if;
  if array_length(_ids, 1) + 1 > public.setting_int('messages.group_max_members', 12) then raise exception 'GROUP_TOO_LARGE'; end if;
  if exists (select 1 from unnest(_ids) m where not public.are_connected(_me, m) or public.is_blocked_between(_me, m)) then
    raise exception 'GROUP_MEMBERS_NOT_CONNECTED';
  end if;
  insert into public.conversations (kind, title, created_by, owner_profile_id) values ('group', _clean, auth.uid(), _me) returning id into _id;
  insert into public.conversation_participants (conversation_id, profile_id) select _id, x from unnest(array_append(_ids, _me)) x;
  foreach _m in array _ids loop
    perform public.notify(_m, 'group_added', 'message', _me, 'conversation', _id, _clean);
  end loop;
  return _id;
end $$;

create or replace function public.add_group_members(_conversation_id uuid, _members uuid[])
returns void language plpgsql security definer set search_path = public as $$
declare _me uuid := public.my_entity_id(); _c public.conversations; _ids uuid[]; _m uuid;
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED'; end if;
  if not public.is_approved(auth.uid()) then raise exception 'NOT_APPROVED'; end if;
  select * into _c from public.conversations where id = _conversation_id for update;
  if _c.id is null or _c.kind <> 'group' or _c.owner_profile_id is distinct from _me or not public.is_participant(_conversation_id) then raise exception 'FORBIDDEN'; end if;
  select array_agg(distinct m) into _ids from unnest(coalesce(_members, '{}'::uuid[])) m
    where m <> _me and not exists (select 1 from public.conversation_participants p where p.conversation_id = _conversation_id and p.profile_id = m);
  if coalesce(array_length(_ids, 1), 0) = 0 then return; end if;
  if exists (select 1 from unnest(_ids) m where not public.are_connected(_me, m) or public.is_blocked_between(_me, m)) then
    raise exception 'GROUP_MEMBERS_NOT_CONNECTED';
  end if;
  if (select count(*) from public.conversation_participants where conversation_id = _conversation_id) + array_length(_ids, 1)
     > public.setting_int('messages.group_max_members', 12) then
    raise exception 'GROUP_TOO_LARGE';
  end if;
  insert into public.conversation_participants (conversation_id, profile_id) select _conversation_id, x from unnest(_ids) x;
  foreach _m in array _ids loop
    perform public.notify(_m, 'group_added', 'message', _me, 'conversation', _conversation_id, _c.title);
  end loop;
end $$;

create or replace function public.leave_conversation(_conversation_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare _me uuid := public.my_entity_id(); _c public.conversations;
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED'; end if;
  select * into _c from public.conversations where id = _conversation_id for update;
  if _c.id is null or _c.kind <> 'group' or not public.is_participant(_conversation_id) then raise exception 'FORBIDDEN'; end if;
  delete from public.conversation_participants where conversation_id = _conversation_id and profile_id = _me;
  if not exists (select 1 from public.conversation_participants where conversation_id = _conversation_id) then
    delete from public.conversations where id = _conversation_id;
  elsif _c.owner_profile_id = _me then
    update public.conversations set owner_profile_id =
      (select profile_id from public.conversation_participants where conversation_id = _conversation_id order by joined_at, profile_id limit 1)
      where id = _conversation_id;
  end if;
end $$;

create or replace function public.conversation_members(_conversation_id uuid)
returns table (id uuid, name text, avatar text, is_demo boolean, is_owner boolean)
language sql stable security definer set search_path = public as $$
  select cp.profile_id, public.entity_name(cp.profile_id), public.card_avatar(cp.profile_id), p.is_demo, coalesce(c.owner_profile_id = cp.profile_id, false)
  from public.conversation_participants cp
  join public.conversations c on c.id = cp.conversation_id
  join public.profiles p on p.id = cp.profile_id
  where cp.conversation_id = _conversation_id and public.is_participant(_conversation_id)
  order by cp.joined_at, cp.profile_id
$$;

drop function public.my_conversations();
create function public.my_conversations()
returns table (id uuid, kind text, title text, member_count int, is_owner boolean, other_id uuid, other_name text, other_avatar text, other_is_demo boolean,
  last_message text, last_has_photo boolean, last_has_audio boolean, last_message_at timestamptz, last_sender_id uuid, last_sender_name text, unread_count int,
  other_last_read_at timestamptz, other_typing_at timestamptz, created_at timestamptz, request_status text, requested_by_me boolean)
language sql stable security definer set search_path = public as $$
  select c.id, c.kind, c.title,
    (select count(*)::int from public.conversation_participants x where x.conversation_id = c.id),
    coalesce(c.owner_profile_id = me.profile_id, false),
    o.profile_id,
    case when o.profile_id is not null then public.entity_name(o.profile_id) end,
    case when o.profile_id is not null then public.card_avatar(o.profile_id) end,
    coalesce(op.is_demo, false),
    lm.body, coalesce(lm.image_path is not null, false), coalesce(lm.audio_path is not null, false), c.last_message_at, lm.sender_profile_id,
    case when lm.sender_profile_id is not null then public.entity_name(lm.sender_profile_id) end,
    (select count(*)::int from public.messages m where m.conversation_id = c.id and m.status = 'visible' and m.sender_profile_id <> me.profile_id
        and (me.last_read_at is null or m.created_at > me.last_read_at)),
    o.last_read_at, o.typing_at, c.created_at,
    case when c.request_status = 'declined' then 'pending' else c.request_status end,
    coalesce(c.requested_by = me.profile_id, false)
  from public.conversation_participants me
  join public.conversations c on c.id = me.conversation_id
  left join lateral (select p.profile_id, p.last_read_at, p.typing_at from public.conversation_participants p
                     where c.kind = 'direct' and p.conversation_id = c.id and p.profile_id <> me.profile_id limit 1) o on true
  left join public.profiles op on op.id = o.profile_id
  left join lateral (select m.body, m.image_path, m.audio_path, m.sender_profile_id from public.messages m where m.conversation_id = c.id and m.status = 'visible' order by m.created_at desc limit 1) lm on true
  where me.profile_id = public.my_entity_id()
    and (c.kind = 'group' or (o.profile_id is not null and not public.is_blocked_between(me.profile_id, o.profile_id)))
    and not (c.request_status = 'declined' and c.requested_by is distinct from me.profile_id)
    and not (c.request_status = 'pending' and c.requested_by is distinct from me.profile_id and lm.sender_profile_id is null)
  order by coalesce(c.last_message_at, c.created_at) desc
$$;

-- ============ VIDEO POSTS + MENTIONS ============
alter table public.posts add column video_path text;
alter table public.posts add column mentioned_profile_ids uuid[] not null default '{}';
alter table public.comments add column mentioned_profile_ids uuid[] not null default '{}';
grant insert (video_path, mentioned_profile_ids) on public.posts to authenticated;
grant insert (mentioned_profile_ids) on public.comments to authenticated;

create or replace function public.sanitize_mentions() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or coalesce(array_length(new.mentioned_profile_ids, 1), 0) = 0 then return new; end if;
  new.mentioned_profile_ids := coalesce((
    select array_agg(s.m) from (
      select distinct m from unnest(new.mentioned_profile_ids) m
      where m <> new.author_profile_id and public.are_connected(new.author_profile_id, m) and not public.is_blocked_between(new.author_profile_id, m)
      limit public.setting_int('community.max_mentions', 10)) s), '{}'::uuid[]);
  return new;
end $$;
create trigger posts_mentions before insert on public.posts for each row execute function public.sanitize_mentions();
create trigger comments_mentions before insert on public.comments for each row execute function public.sanitize_mentions();

create or replace function public.notify_mentions() returns trigger language plpgsql security definer set search_path = public as $$
declare _m uuid; _post uuid := coalesce((to_jsonb(new) ->> 'post_id')::uuid, new.id);
begin
  foreach _m in array new.mentioned_profile_ids loop
    perform public.notify(_m, 'mention', 'mention', new.author_profile_id, 'post', _post, new.body);
  end loop;
  return new;
end $$;
create trigger posts_notify_mentions after insert on public.posts for each row execute function public.notify_mentions();
create trigger comments_notify_mentions after insert on public.comments for each row execute function public.notify_mentions();

-- ============ FOLLOW ============
create table public.follows (
  follower_profile_id uuid not null references public.profiles(id) on delete cascade,
  followed_profile_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_profile_id, followed_profile_id),
  check (follower_profile_id <> followed_profile_id)
);
create index follows_followed_idx on public.follows (followed_profile_id);
grant select on public.follows to authenticated;
grant all on public.follows to service_role;
alter table public.follows enable row level security;
create policy "Members read own follows" on public.follows for select to authenticated
  using (follower_profile_id = public.my_entity_id() or followed_profile_id = public.my_entity_id());

create or replace function public.set_follow(_target uuid, _follow boolean)
returns void language plpgsql security definer set search_path = public as $$
declare _me uuid := public.my_entity_id(); _rows int;
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED'; end if;
  if not coalesce(_follow, false) then
    delete from public.follows where follower_profile_id = _me and followed_profile_id = _target;
    return;
  end if;
  if not public.is_approved(auth.uid()) then raise exception 'NOT_APPROVED'; end if;
  if _target = _me or public.is_blocked_between(_me, _target) or not exists (select 1 from public.member_cards(array[_target])) then
    raise exception 'MEMBER_UNAVAILABLE';
  end if;
  insert into public.follows (follower_profile_id, followed_profile_id) values (_me, _target) on conflict do nothing;
  get diagnostics _rows = row_count;
  if _rows > 0 and not exists (select 1 from public.notifications where profile_id = _target and actor_profile_id = _me and type = 'new_follower'
                               and created_at > now() - interval '7 days') then
    perform public.notify(_target, 'new_follower', 'follow', _me, 'profile', _me, null);
  end if;
end $$;

create or replace function public.unfollow_on_block() returns trigger language plpgsql security definer set search_path = public as $$
begin
  delete from public.follows
    where (follower_profile_id = new.blocker_profile_id and followed_profile_id = new.blocked_profile_id)
       or (follower_profile_id = new.blocked_profile_id and followed_profile_id = new.blocker_profile_id);
  return new;
end $$;
create trigger blocks_unfollow after insert on public.blocks for each row execute function public.unfollow_on_block();

alter table public.notification_preferences drop constraint if exists notification_preferences_type_check;
alter table public.notification_preferences add constraint notification_preferences_type_check
  check (type in ('connection_request','connection_accepted','message','post_reaction','post_comment','mention','follow'));

-- ============ FEED ============
drop function public.feed_posts(uuid, boolean, int);
create function public.feed_posts(_community uuid default null, _saved boolean default false, _limit int default 40, _following boolean default false)
returns table (id uuid, author_id uuid, author_name text, author_avatar text, author_is_demo boolean, community_id uuid, community_name text,
  kind text, body text, image_path text, video_path text, mentions jsonb, visibility text, poll_options text[], poll_counts int[], my_vote int, created_at timestamptz,
  reaction_count int, my_reaction text, comment_count int, saved boolean, is_mine boolean)
language sql stable security definer set search_path = public as $$
  select p.id, p.author_profile_id, public.entity_name(p.author_profile_id), public.card_avatar(a.id), a.is_demo, p.community_id, c.name,
    p.kind, p.body, p.image_path, p.video_path,
    (select coalesce(jsonb_agg(jsonb_build_object('id', m, 'name', public.entity_name(m))), '[]'::jsonb) from unnest(p.mentioned_profile_ids) m),
    p.visibility, p.poll_options,
    (select coalesce(array_agg(coalesce(v.n, 0) order by o.i), '{}')::int[]
       from generate_subscripts(p.poll_options, 1) o(i)
       left join (select pv.option_index, count(*)::int n from public.poll_votes pv where pv.post_id = p.id group by 1) v on v.option_index = o.i - 1),
    (select pv.option_index from public.poll_votes pv where pv.post_id = p.id and pv.profile_id = public.my_entity_id()),
    p.created_at,
    (select count(*)::int from public.post_reactions r where r.post_id = p.id),
    (select r.kind from public.post_reactions r where r.post_id = p.id and r.profile_id = public.my_entity_id()),
    (select count(*)::int from public.comments cm where cm.post_id = p.id and cm.status = 'visible'),
    exists (select 1 from public.saved_posts s where s.post_id = p.id and s.profile_id = public.my_entity_id()),
    p.author_profile_id = public.my_entity_id()
  from public.posts p
  join public.profiles a on a.id = p.author_profile_id
  left join public.communities c on c.id = p.community_id
  where public.can_view_post(p.id)
    and (_community is null or p.community_id = _community)
    and (not coalesce(_saved, false) or exists (select 1 from public.saved_posts s where s.post_id = p.id and s.profile_id = public.my_entity_id()))
    and (not coalesce(_following, false) or exists (select 1 from public.follows f where f.follower_profile_id = public.my_entity_id() and f.followed_profile_id = p.author_profile_id))
  order by p.created_at desc
  limit least(greatest(coalesce(_limit, 40), 1), 100)
$$;

drop function public.post_comments(uuid);
create function public.post_comments(_post_id uuid)
returns table (id uuid, parent_id uuid, author_id uuid, author_name text, author_avatar text, author_is_demo boolean, body text, mentions jsonb, created_at timestamptz, is_mine boolean)
language sql stable security definer set search_path = public as $$
  select cm.id, cm.parent_id, cm.author_profile_id, public.entity_name(cm.author_profile_id), public.card_avatar(a.id), a.is_demo, cm.body,
         (select coalesce(jsonb_agg(jsonb_build_object('id', m, 'name', public.entity_name(m))), '[]'::jsonb) from unnest(cm.mentioned_profile_ids) m),
         cm.created_at, cm.author_profile_id = public.my_entity_id()
  from public.comments cm
  join public.profiles a on a.id = cm.author_profile_id
  where cm.post_id = _post_id and cm.status = 'visible' and public.can_view_post(_post_id)
    and not public.is_blocked_between(public.my_entity_id(), cm.author_profile_id)
  order by cm.created_at
$$;

-- ============ FUNCTION PRIVILEGES ============
do $$
declare _f text;
begin
  foreach _f in array array[
    'public.create_group_conversation(text, uuid[])','public.add_group_members(uuid, uuid[])','public.leave_conversation(uuid)',
    'public.conversation_members(uuid)','public.my_conversations()','public.set_follow(uuid, boolean)',
    'public.feed_posts(uuid, boolean, int, boolean)','public.post_comments(uuid)'] loop
    execute format('revoke execute on function %s from public, anon', _f);
    execute format('grant execute on function %s to authenticated, service_role', _f);
  end loop;
  foreach _f in array array['public.sanitize_mentions()','public.notify_mentions()','public.unfollow_on_block()'] loop
    execute format('revoke execute on function %s from public, anon, authenticated', _f);
  end loop;
end $$;