insert into public.platform_settings (key, value, description)
values ('ai.daily_recommendation_limit', '1'::jsonb, 'Maximum AI suggestion requests a member can make in 24 hours; a membership plan can set its own value.')
on conflict (key) do nothing;

drop policy if exists "Members read client settings" on public.platform_settings;
create policy "Members read client settings"
on public.platform_settings
for select
to authenticated
using (
  key in (
    'ai.daily_recommendation_limit',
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

create table public.ai_recommendation_runs (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index ai_recommendation_runs_profile_created_idx on public.ai_recommendation_runs (profile_id, created_at desc);

grant select on public.ai_recommendation_runs to authenticated;
grant all on public.ai_recommendation_runs to service_role;

alter table public.ai_recommendation_runs enable row level security;

create policy "Members read own AI suggestion requests" on public.ai_recommendation_runs
  for select to authenticated using (profile_id = public.my_entity_id());

create or replace function public.claim_ai_recommendation()
returns uuid
language plpgsql
security definer
set search_path to 'public'
as $function$
declare _entity uuid := public.my_entity_id(); _limit int; _used int; _run uuid;
begin
  if auth.uid() is null or _entity is null then raise exception 'NOT_AUTHENTICATED'; end if;
  if not public.is_approved(_entity) then raise exception 'MEMBER_UNAVAILABLE'; end if;
  if not coalesce((select s.value = 'true'::jsonb from public.platform_settings s where s.key = 'ai.recommendations_enabled'), false) then
    raise exception 'AI_DISABLED';
  end if;
  if not exists (select 1 from public.recommendation_briefs b where b.profile_id = _entity and b.ai_consent_at is not null) then
    raise exception 'AI_CONSENT_REQUIRED';
  end if;
  -- one request at a time per member, so two parallel requests cannot both pass the count
  perform pg_advisory_xact_lock(hashtextextended('ai_recommendation:' || _entity::text, 0));
  _limit := public.plan_limit('ai.daily_recommendation_limit', 1);
  select count(*) into _used from public.ai_recommendation_runs r where r.profile_id = _entity and r.created_at > now() - interval '24 hours';
  if _used >= _limit then raise exception 'AI_LIMIT_REACHED'; end if;
  insert into public.ai_recommendation_runs (profile_id) values (_entity) returning id into _run;
  return _run;
end $function$;

create or replace function public.my_ai_recommendation_allowance()
returns table(used integer, daily_limit integer)
language sql
stable
security definer
set search_path to 'public'
as $function$
  select (select count(*)::int from public.ai_recommendation_runs r where r.profile_id = public.my_entity_id() and r.created_at > now() - interval '24 hours'),
         public.plan_limit('ai.daily_recommendation_limit', 1)
  where auth.uid() is not null
$function$;

revoke execute on function public.claim_ai_recommendation() from public, anon;
grant execute on function public.claim_ai_recommendation() to authenticated, service_role;
revoke execute on function public.my_ai_recommendation_allowance() from public, anon;
grant execute on function public.my_ai_recommendation_allowance() to authenticated, service_role;

-- allow the new limit in the plan editor rule and add the request history to the personal data export
do $$
declare _def text; _new text;
begin
  select pg_get_functiondef(p.oid) into _def from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = 'admin_save_plan';
  _new := replace(_def, $a$('connections.daily_request_limit', 'messages.daily_request_limit')$a$, $b$('connections.daily_request_limit', 'messages.daily_request_limit', 'ai.daily_recommendation_limit')$b$);
  if _new = _def then raise exception 'admin_save_plan: limit list not found'; end if;
  execute _new;

  select pg_get_functiondef(p.oid) into _def from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = 'export_my_data';
  _new := replace(_def, $a$('recommendation_briefs','profile_id')$a$, $b$('recommendation_briefs','profile_id'), ('ai_recommendation_runs','profile_id')$b$);
  if _new = _def then raise exception 'export_my_data: table list not found'; end if;
  execute _new;
end $$;