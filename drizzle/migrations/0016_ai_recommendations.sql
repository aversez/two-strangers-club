create table public.recommendation_briefs (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  interests_text text not null default '' check (char_length(interests_text) <= 600),
  plans_text text not null default '' check (char_length(plans_text) <= 1200),
  ai_consent_at timestamptz,
  result jsonb,
  result_at timestamptz,
  updated_at timestamptz not null default now()
);

grant select, insert, update, delete on public.recommendation_briefs to authenticated;
grant all on public.recommendation_briefs to service_role;

alter table public.recommendation_briefs enable row level security;

create policy "Members read own recommendation brief" on public.recommendation_briefs
  for select to authenticated using (profile_id = public.my_entity_id());
create policy "Members create own recommendation brief" on public.recommendation_briefs
  for insert to authenticated with check (profile_id = public.my_entity_id());
create policy "Members update own recommendation brief" on public.recommendation_briefs
  for update to authenticated using (profile_id = public.my_entity_id()) with check (profile_id = public.my_entity_id());
create policy "Members delete own recommendation brief" on public.recommendation_briefs
  for delete to authenticated using (profile_id = public.my_entity_id());

insert into public.platform_settings (key, value, description)
values ('ai.recommendations_enabled', 'true'::jsonb, 'Members may ask for AI suggestions of experiences and members on the For you page')
on conflict (key) do nothing;

drop policy if exists "Members read client settings" on public.platform_settings;
create policy "Members read client settings"
on public.platform_settings
for select
to authenticated
using (
  key in (
    'ai.recommendations_enabled',
    'community.daily_post_limit',
    'community.max_mentions',
    'connections.daily_request_limit',
    'connections.intro_min_length',
    'legal.versions',
    'matching.min_signals',
    'matching.weights',
    'messages.daily_request_limit',
    'messages.group_max_members',
    'messages.per_minute_limit',
    'messages.request_message_limit',
    'messages.requests_enabled',
    'messages.voice_max_seconds'
  )
);

create or replace function public.export_my_data()
 returns jsonb
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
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
    ('recommendation_briefs','profile_id')
  ) t(tbl, col) loop
    -- device registration secrets are never exported
    execute format('select coalesce(jsonb_agg(to_jsonb(t) - ''token''), ''[]''::jsonb) from public.%I t where t.%I = any($1)', _r.tbl, _r.col)
      using _ids into _rows;
    _out := _out || jsonb_build_object(_r.tbl || '.' || _r.col, _rows);
  end loop;
  insert into public.audit_logs (actor_id, action, entity, entity_id, details) values (_uid, 'data_exported', 'profiles', _uid::text, '{}'::jsonb);
  return _out;
end $function$;