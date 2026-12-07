
-- ============ HELPERS ============
create or replace function public.is_moderator(_user_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role in ('admin','super_admin','moderator'))
$$;
create or replace function public.entity_name(_profile_id uuid)
returns text language sql stable security definer set search_path = public as $$
  select coalesce((select c.display_name from public.couples c where c.primary_profile_id = _profile_id and c.status = 'active'),
                  (select p.display_name from public.profiles p where p.id = _profile_id))
$$;
create or replace function public.is_blocked_between(_a uuid, _b uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.blocks b where (b.blocker_profile_id = _a and b.blocked_profile_id = _b) or (b.blocker_profile_id = _b and b.blocked_profile_id = _a))
$$;
create or replace function public.are_connected(_a uuid, _b uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.connections k where k.profile_a = least(_a,_b) and k.profile_b = greatest(_a,_b))
$$;

insert into public.platform_settings (key, value, description) values
  ('community.daily_post_limit', '20', 'Maximum posts a member can publish in 24 hours.'),
  ('messages.per_minute_limit', '30', 'Maximum messages a member can send per minute.')
on conflict (key) do nothing;

-- ============ COMMUNITIES ============
create table public.communities (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  description text not null default '',
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
grant select on public.communities to authenticated;
grant all on public.communities to service_role;
alter table public.communities enable row level security;
create policy "Members read communities" on public.communities for select to authenticated using (true);

create table public.community_memberships (
  community_id uuid not null references public.communities(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (community_id, profile_id)
);
create index community_memberships_profile_idx on public.community_memberships (profile_id);
grant select, insert, delete on public.community_memberships to authenticated;
grant all on public.community_memberships to service_role;
alter table public.community_memberships enable row level security;
create policy "Members read own memberships" on public.community_memberships for select to authenticated using (profile_id = public.my_entity_id());
create policy "Members join communities" on public.community_memberships for insert to authenticated with check (profile_id = public.my_entity_id() and public.is_approved(auth.uid()));
create policy "Members leave communities" on public.community_memberships for delete to authenticated using (profile_id = public.my_entity_id());

insert into public.communities (id, slug, name, description, sort_order) values
 ('c0000000-0000-4000-8000-000000000001','travel-lovers','Travel Lovers','Routes, hidden places and people to share them with.',1),
 ('c0000000-0000-4000-8000-000000000002','fine-dining','Fine Dining','Tables worth travelling for and cooks worth knowing.',2),
 ('c0000000-0000-4000-8000-000000000003','couples-social-club','Couples Social Club','For couples who like meeting other couples.',3),
 ('c0000000-0000-4000-8000-000000000004','singles-experiences','Singles Experiences','Evenings, outings and ideas for members who come on their own.',4),
 ('c0000000-0000-4000-8000-000000000005','business-networking','Business & Networking','Founders, makers and professionals exchanging notes.',5),
 ('c0000000-0000-4000-8000-000000000006','wellness-lifestyle','Wellness & Lifestyle','Slower mornings, better habits, good company.',6),
 ('c0000000-0000-4000-8000-000000000007','outdoor-adventures','Outdoor Adventures','Trails, slopes and open water.',7),
 ('c0000000-0000-4000-8000-000000000008','weekend-escapes','Weekend Escapes','Two days, one bag, somewhere new.',8);

-- ============ POSTS ============
create table public.posts (
  id uuid primary key default gen_random_uuid(),
  author_profile_id uuid not null references public.profiles(id) on delete cascade,
  community_id uuid references public.communities(id) on delete set null,
  kind text not null default 'text' check (kind in ('text','question','story','travel_plan','invitation','poll')),
  body text not null check (char_length(body) between 1 and 3000),
  image_path text,
  visibility text not null default 'members' check (visibility in ('members','connections')),
  poll_options text[] not null default '{}' check (coalesce(array_length(poll_options, 1), 0) <= 6),
  status text not null default 'visible' check (status in ('visible','removed')),
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  check (kind <> 'poll' or coalesce(array_length(poll_options, 1), 0) >= 2)
);
create index posts_created_idx on public.posts (created_at desc);
create index posts_author_idx on public.posts (author_profile_id, created_at desc);
create index posts_community_idx on public.posts (community_id, created_at desc);
grant select, delete on public.posts to authenticated;
grant insert (author_profile_id, community_id, kind, body, image_path, visibility, poll_options) on public.posts to authenticated;
grant all on public.posts to service_role;
alter table public.posts enable row level security;
create policy "Authors read own posts" on public.posts for select to authenticated using (author_profile_id = public.my_entity_id());
create policy "Moderators read posts" on public.posts for select to authenticated using (public.is_moderator(auth.uid()));
create policy "Approved members publish posts" on public.posts for insert to authenticated
  with check (author_profile_id = public.my_entity_id() and public.is_approved(auth.uid()));
create policy "Authors delete own posts" on public.posts for delete to authenticated using (author_profile_id = public.my_entity_id());

create or replace function public.enforce_post_limit() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.is_demo then return new; end if;
  if (select count(*) from public.posts where author_profile_id = new.author_profile_id and created_at > now() - interval '24 hours')
     >= public.setting_int('community.daily_post_limit', 20) then
    raise exception 'DAILY_POST_LIMIT';
  end if;
  return new;
end $$;
create trigger posts_limit before insert on public.posts for each row execute function public.enforce_post_limit();

create or replace function public.can_view_post(_post_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.posts p
    join public.profiles a on a.id = p.author_profile_id
    where p.id = _post_id and p.status = 'visible'
      and public.is_approved(auth.uid())
      and (not p.is_demo or public.setting_bool('demo.enabled', true))
      and (p.author_profile_id = public.my_entity_id()
           or (public.is_approved(p.author_profile_id)
               and not public.is_blocked_between(public.my_entity_id(), p.author_profile_id)
               and (p.visibility = 'members' or public.are_connected(public.my_entity_id(), p.author_profile_id)))))
$$;

create table public.post_reactions (
  post_id uuid not null references public.posts(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null default 'like' check (kind in ('like','love','inspiring','curious')),
  created_at timestamptz not null default now(),
  primary key (post_id, profile_id)
);
create index post_reactions_profile_idx on public.post_reactions (profile_id);
grant select, insert, update, delete on public.post_reactions to authenticated;
grant all on public.post_reactions to service_role;
alter table public.post_reactions enable row level security;
create policy "Members read own reactions" on public.post_reactions for select to authenticated using (profile_id = public.my_entity_id());
create policy "Members react to visible posts" on public.post_reactions for insert to authenticated with check (profile_id = public.my_entity_id() and public.can_view_post(post_id));
create policy "Members change own reactions" on public.post_reactions for update to authenticated using (profile_id = public.my_entity_id()) with check (profile_id = public.my_entity_id() and public.can_view_post(post_id));
create policy "Members remove own reactions" on public.post_reactions for delete to authenticated using (profile_id = public.my_entity_id());

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  author_profile_id uuid not null references public.profiles(id) on delete cascade,
  parent_id uuid references public.comments(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 1000),
  status text not null default 'visible' check (status in ('visible','removed')),
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);
create index comments_post_idx on public.comments (post_id, created_at);
create index comments_author_idx on public.comments (author_profile_id);
create index comments_parent_idx on public.comments (parent_id);
grant select, delete on public.comments to authenticated;
grant insert (post_id, author_profile_id, parent_id, body) on public.comments to authenticated;
grant all on public.comments to service_role;
alter table public.comments enable row level security;
create policy "Authors read own comments" on public.comments for select to authenticated using (author_profile_id = public.my_entity_id());
create policy "Moderators read comments" on public.comments for select to authenticated using (public.is_moderator(auth.uid()));
create policy "Members comment on visible posts" on public.comments for insert to authenticated with check (author_profile_id = public.my_entity_id() and public.can_view_post(post_id));
create policy "Authors delete own comments" on public.comments for delete to authenticated using (author_profile_id = public.my_entity_id());

create table public.saved_posts (
  post_id uuid not null references public.posts(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, profile_id)
);
create index saved_posts_profile_idx on public.saved_posts (profile_id);
grant select, insert, delete on public.saved_posts to authenticated;
grant all on public.saved_posts to service_role;
alter table public.saved_posts enable row level security;
create policy "Members read own saved posts" on public.saved_posts for select to authenticated using (profile_id = public.my_entity_id());
create policy "Members save visible posts" on public.saved_posts for insert to authenticated with check (profile_id = public.my_entity_id() and public.can_view_post(post_id));
create policy "Members unsave posts" on public.saved_posts for delete to authenticated using (profile_id = public.my_entity_id());

create table public.poll_votes (
  post_id uuid not null references public.posts(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  option_index int not null check (option_index between 0 and 5),
  created_at timestamptz not null default now(),
  primary key (post_id, profile_id)
);
create index poll_votes_profile_idx on public.poll_votes (profile_id);
grant select, insert, delete on public.poll_votes to authenticated;
grant all on public.poll_votes to service_role;
alter table public.poll_votes enable row level security;
create policy "Members read own votes" on public.poll_votes for select to authenticated using (profile_id = public.my_entity_id());
create policy "Members vote on visible polls" on public.poll_votes for insert to authenticated with check (profile_id = public.my_entity_id() and public.can_view_post(post_id));
create policy "Members withdraw own votes" on public.poll_votes for delete to authenticated using (profile_id = public.my_entity_id());

create or replace function public.feed_posts(_community uuid default null, _saved boolean default false, _limit int default 40)
returns table (id uuid, author_id uuid, author_name text, author_avatar text, author_is_demo boolean, community_id uuid, community_name text,
  kind text, body text, image_path text, visibility text, poll_options text[], poll_counts int[], my_vote int, created_at timestamptz,
  reaction_count int, my_reaction text, comment_count int, saved boolean, is_mine boolean)
language sql stable security definer set search_path = public as $$
  select p.id, p.author_profile_id, public.entity_name(p.author_profile_id), a.avatar_url, a.is_demo, p.community_id, c.name,
    p.kind, p.body, p.image_path, p.visibility, p.poll_options,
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
  order by p.created_at desc
  limit least(greatest(coalesce(_limit, 40), 1), 100)
$$;

create or replace function public.post_comments(_post_id uuid)
returns table (id uuid, parent_id uuid, author_id uuid, author_name text, author_avatar text, author_is_demo boolean, body text, created_at timestamptz, is_mine boolean)
language sql stable security definer set search_path = public as $$
  select cm.id, cm.parent_id, cm.author_profile_id, public.entity_name(cm.author_profile_id), a.avatar_url, a.is_demo, cm.body, cm.created_at,
         cm.author_profile_id = public.my_entity_id()
  from public.comments cm
  join public.profiles a on a.id = cm.author_profile_id
  where cm.post_id = _post_id and cm.status = 'visible' and public.can_view_post(_post_id)
    and not public.is_blocked_between(public.my_entity_id(), cm.author_profile_id)
  order by cm.created_at
$$;

-- post photos storage
create policy "Members upload own post photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'post-media' and (storage.foldername(name))[1] = auth.uid()::text and public.is_approved(auth.uid()));
create policy "Members delete own post photos" on storage.objects for delete to authenticated
  using (bucket_id = 'post-media' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Approved members view post photos" on storage.objects for select to authenticated
  using (bucket_id = 'post-media' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_approved(auth.uid())));

-- ============ MESSAGING ============
create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  kind text not null default 'direct' check (kind in ('direct','group')),
  title text,
  created_by uuid,
  created_at timestamptz not null default now(),
  last_message_at timestamptz
);
create table public.conversation_participants (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  last_read_at timestamptz,
  typing_at timestamptz,
  primary key (conversation_id, profile_id)
);
create index conversation_participants_profile_idx on public.conversation_participants (profile_id);
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_profile_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 4000),
  status text not null default 'visible' check (status in ('visible','removed')),
  created_at timestamptz not null default now()
);
create index messages_conversation_idx on public.messages (conversation_id, created_at);
create index messages_sender_idx on public.messages (sender_profile_id, created_at desc);

create or replace function public.is_participant(_conversation_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.conversation_participants cp where cp.conversation_id = _conversation_id and cp.profile_id = public.my_entity_id())
$$;

grant select on public.conversations to authenticated;
grant all on public.conversations to service_role;
alter table public.conversations enable row level security;
create policy "Participants read conversations" on public.conversations for select to authenticated using (public.is_participant(id));

grant select on public.conversation_participants to authenticated;
grant update (last_read_at, typing_at) on public.conversation_participants to authenticated;
grant all on public.conversation_participants to service_role;
alter table public.conversation_participants enable row level security;
create policy "Participants read participants" on public.conversation_participants for select to authenticated using (public.is_participant(conversation_id));
create policy "Participants update own read state" on public.conversation_participants for update to authenticated
  using (profile_id = public.my_entity_id()) with check (profile_id = public.my_entity_id());

grant select on public.messages to authenticated;
grant insert (conversation_id, sender_profile_id, body) on public.messages to authenticated;
grant all on public.messages to service_role;
alter table public.messages enable row level security;
create policy "Participants read messages" on public.messages for select to authenticated using (public.is_participant(conversation_id));
create policy "Participants send messages" on public.messages for insert to authenticated
  with check (sender_profile_id = public.my_entity_id() and public.is_participant(conversation_id) and public.is_approved(auth.uid()));

create or replace function public.enforce_message_rules() returns trigger language plpgsql security definer set search_path = public as $$
declare _kind text; _other uuid;
begin
  select kind into _kind from public.conversations where id = new.conversation_id;
  if _kind = 'direct' then
    select profile_id into _other from public.conversation_participants where conversation_id = new.conversation_id and profile_id <> new.sender_profile_id limit 1;
    if _other is null or public.is_blocked_between(new.sender_profile_id, _other) then raise exception 'MEMBER_UNAVAILABLE'; end if;
    if not public.are_connected(new.sender_profile_id, _other) then raise exception 'NOT_CONNECTED'; end if;
  end if;
  if (select count(*) from public.messages where sender_profile_id = new.sender_profile_id and created_at > now() - interval '1 minute')
     >= public.setting_int('messages.per_minute_limit', 30) then
    raise exception 'MESSAGE_RATE_LIMIT';
  end if;
  return new;
end $$;
create trigger messages_rules before insert on public.messages for each row execute function public.enforce_message_rules();

create or replace function public.after_message_insert() returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.conversations set last_message_at = new.created_at where id = new.conversation_id;
  update public.conversation_participants set last_read_at = new.created_at, typing_at = null
    where conversation_id = new.conversation_id and profile_id = new.sender_profile_id;
  return new;
end $$;
create trigger messages_after_insert after insert on public.messages for each row execute function public.after_message_insert();

create or replace function public.start_conversation(_other uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare _me uuid := public.my_entity_id(); _id uuid;
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED'; end if;
  if not public.is_approved(auth.uid()) then raise exception 'NOT_APPROVED'; end if;
  if _other = _me or public.is_blocked_between(_me, _other) then raise exception 'MEMBER_UNAVAILABLE'; end if;
  if not public.are_connected(_me, _other) then raise exception 'NOT_CONNECTED'; end if;
  select c.id into _id from public.conversations c
    where c.kind = 'direct'
      and exists (select 1 from public.conversation_participants p where p.conversation_id = c.id and p.profile_id = _me)
      and exists (select 1 from public.conversation_participants p where p.conversation_id = c.id and p.profile_id = _other)
    limit 1;
  if _id is null then
    insert into public.conversations (kind, created_by) values ('direct', auth.uid()) returning id into _id;
    insert into public.conversation_participants (conversation_id, profile_id) values (_id, _me), (_id, _other);
  end if;
  return _id;
end $$;

create or replace function public.my_conversations()
returns table (id uuid, other_id uuid, other_name text, other_avatar text, other_is_demo boolean, last_message text, last_message_at timestamptz,
  last_sender_id uuid, unread_count int, other_last_read_at timestamptz, other_typing_at timestamptz, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select c.id, o.profile_id, public.entity_name(o.profile_id), op.avatar_url, op.is_demo,
    lm.body, c.last_message_at, lm.sender_profile_id,
    (select count(*)::int from public.messages m where m.conversation_id = c.id and m.status = 'visible' and m.sender_profile_id <> me.profile_id
        and (me.last_read_at is null or m.created_at > me.last_read_at)),
    o.last_read_at, o.typing_at, c.created_at
  from public.conversation_participants me
  join public.conversations c on c.id = me.conversation_id
  join public.conversation_participants o on o.conversation_id = c.id and o.profile_id <> me.profile_id
  join public.profiles op on op.id = o.profile_id
  left join lateral (select m.body, m.sender_profile_id from public.messages m where m.conversation_id = c.id and m.status = 'visible' order by m.created_at desc limit 1) lm on true
  where me.profile_id = public.my_entity_id() and c.kind = 'direct'
    and not public.is_blocked_between(me.profile_id, o.profile_id)
  order by coalesce(c.last_message_at, c.created_at) desc
$$;

-- ============ NOTIFICATIONS ============
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  type text not null,
  actor_profile_id uuid references public.profiles(id) on delete cascade,
  entity_type text,
  entity_id uuid,
  preview text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_profile_idx on public.notifications (profile_id, created_at desc);
create index notifications_actor_idx on public.notifications (actor_profile_id);
grant select on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;
grant all on public.notifications to service_role;
alter table public.notifications enable row level security;
create policy "Members read own notifications" on public.notifications for select to authenticated using (profile_id = public.my_entity_id());
create policy "Members mark own notifications" on public.notifications for update to authenticated using (profile_id = public.my_entity_id()) with check (profile_id = public.my_entity_id());

create table public.notification_preferences (
  profile_id uuid not null references public.profiles(id) on delete cascade,
  type text not null check (type in ('connection_request','connection_accepted','message','post_reaction','post_comment')),
  enabled boolean not null default true,
  updated_at timestamptz not null default now(),
  primary key (profile_id, type)
);
grant select, insert, update on public.notification_preferences to authenticated;
grant all on public.notification_preferences to service_role;
alter table public.notification_preferences enable row level security;
create policy "Members read own notification preferences" on public.notification_preferences for select to authenticated using (profile_id = public.my_entity_id());
create policy "Members add own notification preferences" on public.notification_preferences for insert to authenticated with check (profile_id = public.my_entity_id());
create policy "Members change own notification preferences" on public.notification_preferences for update to authenticated using (profile_id = public.my_entity_id()) with check (profile_id = public.my_entity_id());

create or replace function public.notify(_to uuid, _type text, _pref text, _actor uuid, _entity_type text, _entity_id uuid, _preview text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if _to is null or _to = _actor then return; end if;
  if exists (select 1 from public.profiles where id = _to and is_demo) then return; end if;
  if exists (select 1 from public.notification_preferences where profile_id = _to and type = _pref and not enabled) then return; end if;
  if _actor is not null and public.is_blocked_between(_to, _actor) then return; end if;
  -- one unread notification per conversation is enough
  if _type = 'message' and exists (select 1 from public.notifications where profile_id = _to and type = 'message' and entity_id = _entity_id and read_at is null) then return; end if;
  insert into public.notifications (profile_id, type, actor_profile_id, entity_type, entity_id, preview)
    values (_to, _type, _actor, _entity_type, _entity_id, left(_preview, 140));
end $$;

create or replace function public.notify_connection_request() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    perform public.notify(new.to_profile_id, 'connection_request', 'connection_request', new.from_profile_id, 'connection_request', new.id, new.why);
  elsif new.status is distinct from old.status then
    if new.status = 'accepted' then
      perform public.notify(new.from_profile_id, 'connection_accepted', 'connection_accepted', new.to_profile_id, 'connection_request', new.id, null);
    elsif new.status = 'info_requested' then
      perform public.notify(new.from_profile_id, 'connection_question', 'connection_request', new.to_profile_id, 'connection_request', new.id, new.response_message);
    end if;
  end if;
  return new;
end $$;
create trigger connection_requests_notify after insert or update on public.connection_requests for each row execute function public.notify_connection_request();

create or replace function public.notify_message() returns trigger language plpgsql security definer set search_path = public as $$
declare _p record;
begin
  for _p in select profile_id from public.conversation_participants where conversation_id = new.conversation_id and profile_id <> new.sender_profile_id loop
    perform public.notify(_p.profile_id, 'message', 'message', new.sender_profile_id, 'conversation', new.conversation_id, new.body);
  end loop;
  return new;
end $$;
create trigger messages_notify after insert on public.messages for each row execute function public.notify_message();

create or replace function public.notify_post_reaction() returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.notify((select author_profile_id from public.posts where id = new.post_id), 'post_reaction', 'post_reaction', new.profile_id, 'post', new.post_id, null);
  return new;
end $$;
create trigger post_reactions_notify after insert on public.post_reactions for each row execute function public.notify_post_reaction();

create or replace function public.notify_comment() returns trigger language plpgsql security definer set search_path = public as $$
declare _post_author uuid; _parent_author uuid;
begin
  if new.is_demo then return new; end if;
  select author_profile_id into _post_author from public.posts where id = new.post_id;
  perform public.notify(_post_author, 'post_comment', 'post_comment', new.author_profile_id, 'post', new.post_id, new.body);
  if new.parent_id is not null then
    select author_profile_id into _parent_author from public.comments where id = new.parent_id;
    if _parent_author is distinct from _post_author then
      perform public.notify(_parent_author, 'comment_reply', 'post_comment', new.author_profile_id, 'post', new.post_id, new.body);
    end if;
  end if;
  return new;
end $$;
create trigger comments_notify after insert on public.comments for each row execute function public.notify_comment();

create or replace function public.notifications_feed(_limit int default 50)
returns table (id uuid, type text, actor_id uuid, actor_name text, actor_avatar text, entity_type text, entity_id uuid, preview text, read_at timestamptz, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select n.id, n.type, n.actor_profile_id, public.entity_name(n.actor_profile_id), a.avatar_url, n.entity_type, n.entity_id, n.preview, n.read_at, n.created_at
  from public.notifications n
  left join public.profiles a on a.id = n.actor_profile_id
  where n.profile_id = public.my_entity_id()
  order by n.created_at desc
  limit least(greatest(coalesce(_limit, 50), 1), 200)
$$;

alter publication supabase_realtime add table public.messages;
alter publication supabase_realtime add table public.conversation_participants;
alter publication supabase_realtime add table public.notifications;

-- ============ MODERATION ============
alter table public.reports add column post_id uuid references public.posts(id) on delete set null;
alter table public.reports add column comment_id uuid references public.comments(id) on delete set null;
alter table public.reports add column message_id uuid references public.messages(id) on delete set null;
alter table public.reports add column content_snapshot text;
create index reports_post_idx on public.reports (post_id);
create index reports_comment_idx on public.reports (comment_id);
create index reports_message_idx on public.reports (message_id);
create policy "Moderators read reports" on public.reports for select to authenticated using (public.is_moderator(auth.uid()));

create table public.moderation_actions (
  id uuid primary key default gen_random_uuid(),
  moderator_id uuid not null,
  action text not null,
  report_id uuid references public.reports(id) on delete set null,
  target_profile_id uuid references public.profiles(id) on delete set null,
  reason text,
  created_at timestamptz not null default now()
);
create index moderation_actions_report_idx on public.moderation_actions (report_id);
create index moderation_actions_target_idx on public.moderation_actions (target_profile_id);
grant select on public.moderation_actions to authenticated;
grant all on public.moderation_actions to service_role;
alter table public.moderation_actions enable row level security;
create policy "Moderators read moderation actions" on public.moderation_actions for select to authenticated using (public.is_moderator(auth.uid()));

create or replace function public.report_content(_kind text, _content_id uuid, _reason text, _details text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare _me uuid := public.my_entity_id(); _author uuid; _body text; _id uuid;
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED'; end if;
  if _kind = 'post' then
    if not public.can_view_post(_content_id) then raise exception 'CONTENT_UNAVAILABLE'; end if;
    select author_profile_id, body into _author, _body from public.posts where id = _content_id;
  elsif _kind = 'comment' then
    select c.author_profile_id, c.body into _author, _body from public.comments c where c.id = _content_id and public.can_view_post(c.post_id);
  elsif _kind = 'message' then
    select m.sender_profile_id, m.body into _author, _body from public.messages m where m.id = _content_id and public.is_participant(m.conversation_id);
  else raise exception 'CONTENT_UNAVAILABLE';
  end if;
  if _author is null or _author = _me then raise exception 'CONTENT_UNAVAILABLE'; end if;
  insert into public.reports (reporter_profile_id, target_profile_id, reason, details, post_id, comment_id, message_id, content_snapshot)
  values (_me, _author, _reason, nullif(trim(coalesce(_details, '')), ''),
          case when _kind = 'post' then _content_id end, case when _kind = 'comment' then _content_id end, case when _kind = 'message' then _content_id end,
          left(_body, 1000))
  returning id into _id;
  return _id;
end $$;

create or replace function public.moderation_reports()
returns table (id uuid, reporter_name text, target_id uuid, target_name text, reason text, details text, status text, content_kind text,
  content_snapshot text, content_status text, created_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_moderator(auth.uid()) then raise exception 'FORBIDDEN'; end if;
  return query
  select r.id, public.entity_name(r.reporter_profile_id), r.target_profile_id, public.entity_name(r.target_profile_id), r.reason, r.details, r.status,
    case when r.post_id is not null then 'post' when r.comment_id is not null then 'comment' when r.message_id is not null then 'message'
         when r.content_snapshot is not null then 'deleted' else 'profile' end,
    r.content_snapshot,
    coalesce((select p.status from public.posts p where p.id = r.post_id), (select c.status from public.comments c where c.id = r.comment_id),
             (select m.status from public.messages m where m.id = r.message_id)),
    r.created_at
  from public.reports r
  order by r.created_at desc
  limit 300;
end $$;

create or replace function public.moderate_report(_report_id uuid, _action text, _reason text default null)
returns void language plpgsql security definer set search_path = public as $$
declare _r public.reports;
begin
  if not public.is_moderator(auth.uid()) then raise exception 'FORBIDDEN'; end if;
  select * into _r from public.reports where id = _report_id for update;
  if _r.id is null then raise exception 'REPORT_NOT_FOUND'; end if;
  if _action in ('remove_content', 'restore_content') then
    update public.posts set status = case when _action = 'remove_content' then 'removed' else 'visible' end where id = _r.post_id;
    update public.comments set status = case when _action = 'remove_content' then 'removed' else 'visible' end where id = _r.comment_id;
    update public.messages set status = case when _action = 'remove_content' then 'removed' else 'visible' end where id = _r.message_id;
    update public.reports set status = case when _action = 'remove_content' then 'resolved' else 'reviewing' end, resolved_by = auth.uid() where id = _report_id;
  elsif _action = 'resolve' then
    update public.reports set status = 'resolved', resolved_by = auth.uid() where id = _report_id;
  elsif _action = 'dismiss' then
    update public.reports set status = 'dismissed', resolved_by = auth.uid() where id = _report_id;
  else raise exception 'UNKNOWN_ACTION';
  end if;
  insert into public.moderation_actions (moderator_id, action, report_id, target_profile_id, reason) values (auth.uid(), _action, _report_id, _r.target_profile_id, _reason);
end $$;

-- ============ FUNCTION PRIVILEGES ============
do $$
declare _f text;
begin
  foreach _f in array array[
    'public.is_moderator(uuid)','public.entity_name(uuid)','public.is_blocked_between(uuid, uuid)','public.are_connected(uuid, uuid)',
    'public.can_view_post(uuid)','public.feed_posts(uuid, boolean, int)','public.post_comments(uuid)','public.is_participant(uuid)',
    'public.start_conversation(uuid)','public.my_conversations()','public.notifications_feed(int)',
    'public.report_content(text, uuid, text, text)','public.moderation_reports()','public.moderate_report(uuid, text, text)'] loop
    execute format('revoke execute on function %s from public, anon', _f);
    execute format('grant execute on function %s to authenticated, service_role', _f);
  end loop;
  foreach _f in array array[
    'public.notify(uuid, text, text, uuid, text, uuid, text)','public.enforce_post_limit()','public.enforce_message_rules()','public.after_message_insert()',
    'public.notify_connection_request()','public.notify_message()','public.notify_post_reaction()','public.notify_comment()'] loop
    execute format('revoke execute on function %s from public, anon, authenticated', _f);
  end loop;
end $$;

-- ============ DEMO CONTENT (is_demo = true) ============
insert into public.posts (id, author_profile_id, community_id, kind, body, poll_options, is_demo, created_at) values
('e0000000-0000-4000-8000-000000000001','d0000000-0000-4000-8000-000000000003','c0000000-0000-4000-8000-000000000002','invitation','Opening a 2015 Fetească Neagră on Friday for six people who have never met. Two seats left at my table in Bucharest — who is curious?','{}',true, now() - interval '3 hours'),
('e0000000-0000-4000-8000-000000000002','d0000000-0000-4000-8000-000000000007','c0000000-0000-4000-8000-000000000001','travel_plan','Planning ten days along the Alentejo coast in May. No fixed route, just a car, a notebook and long lunches. Would love a travel companion or two.','{}',true, now() - interval '7 hours'),
('e0000000-0000-4000-8000-000000000003','d0000000-0000-4000-8000-000000000019','c0000000-0000-4000-8000-000000000003','question','Couples of the club: what is the best thing you have done together with another couple? We are collecting ideas for spring.','{}',true, now() - interval '11 hours'),
('e0000000-0000-4000-8000-000000000004','d0000000-0000-4000-8000-000000000006','c0000000-0000-4000-8000-000000000004','story','Played the Bach suites for twelve strangers in a living room last night. Nobody looked at a phone for ninety minutes. That silence was the best applause.','{}',true, now() - interval '20 hours'),
('e0000000-0000-4000-8000-000000000005','d0000000-0000-4000-8000-000000000005','c0000000-0000-4000-8000-000000000005','question','Founders here: how do you protect your evenings? I am experimenting with a hard stop at seven and a real dinner.','{}',true, now() - interval '26 hours'),
('e0000000-0000-4000-8000-000000000006','d0000000-0000-4000-8000-000000000017','c0000000-0000-4000-8000-000000000006','poll','Which retreat would you actually take three days off for?','{Silent mountain retreat,Sea swimming and sauna,Yoga and long walks,Cooking and slow dinners}',true, now() - interval '30 hours'),
('e0000000-0000-4000-8000-000000000007','d0000000-0000-4000-8000-000000000014','c0000000-0000-4000-8000-000000000007','invitation','Taking the boat out on Lake Starnberg the first warm Sunday. Room for four. No experience needed, only a jumper.','{}',true, now() - interval '2 days'),
('e0000000-0000-4000-8000-000000000008','d0000000-0000-4000-8000-000000000012',null,'text','A good dinner party needs one person who asks real questions and one who refills glasses without being asked. Everything else is decoration.','{}',true, now() - interval '2 days 5 hours'),
('e0000000-0000-4000-8000-000000000009','d0000000-0000-4000-8000-000000000023','c0000000-0000-4000-8000-000000000008','travel_plan','Marcus and I are thinking Copenhagen for a long weekend in June: design, harbour baths and too much pastry. Other couples welcome.','{}',true, now() - interval '3 days'),
('e0000000-0000-4000-8000-000000000010','d0000000-0000-4000-8000-000000000001',null,'story','A visitor stood in front of one painting for forty minutes today. When I asked why, she said it reminded her of someone she had not met yet. I have been thinking about that all evening.','{}',true, now() - interval '3 days 8 hours'),
('e0000000-0000-4000-8000-000000000011','d0000000-0000-4000-8000-000000000016','c0000000-0000-4000-8000-000000000001','question','Looking for the quietest neighbourhood in Tokyo for a week of photographing early mornings. Recommendations?','{}',true, now() - interval '4 days'),
('e0000000-0000-4000-8000-000000000012','d0000000-0000-4000-8000-000000000021','c0000000-0000-4000-8000-000000000002','text','Harvest is done. Julien says this vintage tastes like a long conversation. We will open the first bottles with whoever comes to Lyon this winter.','{}',true, now() - interval '5 days');

insert into public.comments (post_id, author_profile_id, body, is_demo, created_at) values
('e0000000-0000-4000-8000-000000000001','d0000000-0000-4000-8000-000000000008','Count me in. I will bring something from Cluj.',true, now() - interval '2 hours'),
('e0000000-0000-4000-8000-000000000001','d0000000-0000-4000-8000-000000000015','Friday works. Is there a theme, or do we let the wine decide?',true, now() - interval '1 hour'),
('e0000000-0000-4000-8000-000000000002','d0000000-0000-4000-8000-000000000002','Stay in Comporta at least two nights. The rice fields at sunset are worth the detour.',true, now() - interval '6 hours'),
('e0000000-0000-4000-8000-000000000003','d0000000-0000-4000-8000-000000000021','A cooking weekend in the Beaujolais with friends we had met only once. We still talk about it.',true, now() - interval '9 hours'),
('e0000000-0000-4000-8000-000000000003','d0000000-0000-4000-8000-000000000023','Blind restaurant swap: each couple books for the other. Chaos, in a good way.',true, now() - interval '8 hours'),
('e0000000-0000-4000-8000-000000000005','d0000000-0000-4000-8000-000000000008','Phone in a drawer at seven. It felt absurd for a week and then it changed everything.',true, now() - interval '24 hours'),
('e0000000-0000-4000-8000-000000000008','d0000000-0000-4000-8000-000000000003','And one person who knows when to open the second bottle.',true, now() - interval '2 days'),
('e0000000-0000-4000-8000-000000000010','d0000000-0000-4000-8000-000000000006','That sentence will stay with me too.',true, now() - interval '3 days');

insert into public.post_reactions (post_id, profile_id, kind) values
('e0000000-0000-4000-8000-000000000001','d0000000-0000-4000-8000-000000000001','love'),('e0000000-0000-4000-8000-000000000001','d0000000-0000-4000-8000-000000000012','like'),
('e0000000-0000-4000-8000-000000000001','d0000000-0000-4000-8000-000000000008','curious'),('e0000000-0000-4000-8000-000000000002','d0000000-0000-4000-8000-000000000014','like'),
('e0000000-0000-4000-8000-000000000002','d0000000-0000-4000-8000-000000000016','inspiring'),('e0000000-0000-4000-8000-000000000004','d0000000-0000-4000-8000-000000000001','love'),
('e0000000-0000-4000-8000-000000000004','d0000000-0000-4000-8000-000000000018','inspiring'),('e0000000-0000-4000-8000-000000000004','d0000000-0000-4000-8000-000000000009','love'),
('e0000000-0000-4000-8000-000000000008','d0000000-0000-4000-8000-000000000013','like'),('e0000000-0000-4000-8000-000000000008','d0000000-0000-4000-8000-000000000019','like'),
('e0000000-0000-4000-8000-000000000010','d0000000-0000-4000-8000-000000000007','love'),('e0000000-0000-4000-8000-000000000010','d0000000-0000-4000-8000-000000000004','inspiring');

insert into public.poll_votes (post_id, profile_id, option_index) values
('e0000000-0000-4000-8000-000000000006','d0000000-0000-4000-8000-000000000009',1),('e0000000-0000-4000-8000-000000000006','d0000000-0000-4000-8000-000000000011',2),
('e0000000-0000-4000-8000-000000000006','d0000000-0000-4000-8000-000000000012',3),('e0000000-0000-4000-8000-000000000006','d0000000-0000-4000-8000-000000000006',0),
('e0000000-0000-4000-8000-000000000006','d0000000-0000-4000-8000-000000000014',1);
