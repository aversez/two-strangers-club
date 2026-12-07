-- Which hosts count as a development preview (never the published site or a custom domain).
create or replace function public.is_preview_host(_host text)
returns boolean language sql immutable set search_path = public as $fn$
  select coalesce(lower(_host) ~ ('^(localhost|127\.0\.0\.1'
    || '|(id-preview|preview)(-[a-z0-9]+)?--[a-z0-9-]+(\.[a-z0-9-]+)?\.(lovable\.app|gpt-eng\.com|gptengineer\.run)'
    || '|project--[0-9a-f-]{36}-dev\.(lovable\.app|gpt-eng\.com|gptengineer\.run)'
    || '|live--[0-9a-f-]{36}(-thr[_-][a-z0-9]+)?\.[a-z0-9-]+\.(lovable\.app|gpt-eng\.com|gptengineer\.run)'
    || '|[a-z0-9-]+\.(lovableproject\.com|lovableproject-dev\.com))$'), false)
$fn$;

-- True only for browser requests coming from a development preview. No origin (server code, phone apps) = not a preview.
create or replace function public.request_is_preview()
returns boolean language sql stable set search_path = public as $fn$
  select public.is_preview_host(substring(lower(
    nullif(current_setting('request.headers', true), '')::json ->> 'origin') from '^https?://([^/:]+)'))
$fn$;

-- The one rule for showing demo rows: switched on explicitly AND opened in a development preview.
create or replace function public.demo_visible()
returns boolean language sql stable security definer set search_path = public as $fn$
  select coalesce((select s.value = 'true'::jsonb from public.platform_settings s where s.key = 'demo.enabled'), false)
     and public.request_is_preview()
$fn$;

create or replace function public.is_demo_profile(_profile_id uuid)
returns boolean language sql stable security definer set search_path = public as $fn$
  select exists (select 1 from public.profiles p where p.id = _profile_id and p.is_demo)
$fn$;

revoke execute on function public.demo_visible() from public, anon;
grant execute on function public.demo_visible() to authenticated, service_role;
revoke execute on function public.is_demo_profile(uuid) from public, anon;
grant execute on function public.is_demo_profile(uuid) to authenticated, service_role;

-- Switch every existing demo check to the one rule, and close the read paths that had none.
do $do$
declare
  r record; _def text; _n int := 0; _p text[];
  _old constant text := 'public.setting_bool(''demo.enabled'', true)';
  _patches constant text[][] := array[
    ['post_comments',
     $o$where cm.post_id = _post_id and cm.status = 'visible' and public.can_view_post(_post_id)$o$,
     $n$where cm.post_id = _post_id and cm.status = 'visible' and public.can_view_post(_post_id) and (not a.is_demo or public.demo_visible())$n$],
    ['feed_posts',
     $o$(select count(*)::int from public.comments cm where cm.post_id = p.id and cm.status = 'visible')$o$,
     $n$(select count(*)::int from public.comments cm where cm.post_id = p.id and cm.status = 'visible' and (not cm.is_demo or public.demo_visible()))$n$],
    ['my_conversations',
     $o$where me.profile_id = public.my_entity_id()$o$,
     $n$where me.profile_id = public.my_entity_id() and (not coalesce(op.is_demo, false) or public.demo_visible())$n$],
    ['conversation_members',
     $o$where cp.conversation_id = _conversation_id and public.is_participant(_conversation_id)$o$,
     $n$where cp.conversation_id = _conversation_id and public.is_participant(_conversation_id) and (not p.is_demo or public.demo_visible())$n$],
    ['notifications_feed',
     $o$where n.profile_id = public.my_entity_id()$o$,
     $n$where n.profile_id = public.my_entity_id() and (a.id is null or not a.is_demo or public.demo_visible())$n$]
  ];
begin
  for r in
    select p.oid from pg_proc p
    where p.pronamespace = 'public'::regnamespace and p.prokind = 'f' and position(_old in pg_get_functiondef(p.oid)) > 0
  loop
    execute replace(pg_get_functiondef(r.oid), _old, 'public.demo_visible()');
    _n := _n + 1;
  end loop;
  if _n = 0 then raise exception 'no demo checks found to switch'; end if;

  foreach _p slice 1 in array _patches loop
    select pg_get_functiondef(p.oid) into strict _def from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = _p[1];
    if position(_p[2] in _def) = 0 then raise exception 'patch target not found in %', _p[1]; end if;
    execute replace(_def, _p[2], _p[3]);
  end loop;

  if exists (select 1 from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prokind = 'f'
             and pg_get_functiondef(p.oid) ~ 'setting_bool\(''demo\.enabled''') then
    raise exception 'an old demo check is still in place';
  end if;
end $do$;

-- Tables the app reads directly: hide rows that involve demo members under the same rule.
create policy "Demo requests only where demo content is shown" on public.connection_requests
  as restrictive for select to authenticated
  using ((select public.demo_visible())
         or not (is_demo or public.is_demo_profile(from_profile_id) or public.is_demo_profile(to_profile_id)));

create policy "Demo connections only where demo content is shown" on public.connections
  as restrictive for select to authenticated
  using ((select public.demo_visible())
         or not (public.is_demo_profile(profile_a) or public.is_demo_profile(profile_b)));