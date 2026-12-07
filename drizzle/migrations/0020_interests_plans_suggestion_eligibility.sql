alter table public.recommendation_briefs
  add column activities text[] not null default '{}',
  add column event_categories text[] not null default '{}',
  add column destinations text not null default '',
  add column period_from date,
  add column period_to date,
  add column open_to_local_invites boolean not null default false,
  add column field_visibility jsonb not null default '{}'::jsonb;

alter table public.recommendation_briefs
  add constraint recommendation_briefs_destinations_len check (char_length(destinations) <= 300),
  add constraint recommendation_briefs_activities_len check (cardinality(activities) <= 30),
  add constraint recommendation_briefs_categories_len check (cardinality(event_categories) <= 20),
  add constraint recommendation_briefs_period_order check (period_from is null or period_to is null or period_from <= period_to),
  add constraint recommendation_briefs_visibility_object check (jsonb_typeof(field_visibility) = 'object');

create table public.recommendation_dismissals (
  profile_id uuid not null references public.profiles(id) on delete cascade,
  target_kind text not null check (target_kind in ('event', 'member')),
  target_id uuid not null,
  reason text not null check (reason in ('hidden', 'not_interested')),
  category text check (category is null or char_length(category) <= 40),
  created_at timestamptz not null default now(),
  primary key (profile_id, target_kind, target_id)
);

grant select, insert, update, delete on public.recommendation_dismissals to authenticated;
grant all on public.recommendation_dismissals to service_role;

alter table public.recommendation_dismissals enable row level security;

create policy "Members read own dismissals" on public.recommendation_dismissals
  for select to authenticated using (profile_id = public.my_entity_id());
create policy "Members add own dismissals" on public.recommendation_dismissals
  for insert to authenticated with check (profile_id = public.my_entity_id());
create policy "Members change own dismissals" on public.recommendation_dismissals
  for update to authenticated using (profile_id = public.my_entity_id()) with check (profile_id = public.my_entity_id());
create policy "Members remove own dismissals" on public.recommendation_dismissals
  for delete to authenticated using (profile_id = public.my_entity_id());

-- Members who may be suggested to the caller: everything member_cards enforces (approval, blocks, demo rule,
-- the other member's visibility, the caller's discovery preferences) plus the other direction.
create or replace function public.suggestion_member_ids()
returns setof uuid
language sql
stable
security definer
set search_path = public
as $$
  with me as (
    select p.id, p.account_type, p.country, p.intentions, p.visibility,
           extract(year from age(current_date, pp.date_of_birth))::int as my_age,
           array_remove(array[p.id, (select own.id from public.profiles own where own.user_id = auth.uid())], null) as my_ids
    from public.profiles p
    left join public.profile_private pp on pp.profile_id = p.id
    where p.id = public.my_entity_id()
  )
  select mc.id
  from public.member_cards(null) mc
  cross join me
  join public.profiles o on o.id = mc.id
  join public.profile_private opp on opp.profile_id = o.id
  left join public.discovery_preferences od on od.profile_id = o.id
  where mc.connection_state in ('none', 'pending_in')
    and opp.date_of_birth is not null
    and extract(year from age(current_date, opp.date_of_birth)) >= 18
    and (me.visibility = 'members' or (me.visibility = 'compatible' and me.intentions && o.intentions))
    and me.account_type = any(coalesce(od.account_types, array['individual', 'couple']::public.account_type[]))
    and (me.my_age is null or me.my_age between coalesce(od.min_age, 18) and coalesce(od.max_age, 99))
    and (not coalesce(od.same_country_only, false) or o.country = me.country)
    and not exists (
      select 1 from public.reports r
      where (r.reporter_profile_id = any(me.my_ids)
             and (r.target_profile_id = o.id or r.target_profile_id in (select c.partner_profile_id from public.couples c where c.primary_profile_id = o.id)))
         or (r.target_profile_id = any(me.my_ids)
             and (r.reporter_profile_id = o.id or r.reporter_profile_id in (select c.partner_profile_id from public.couples c where c.primary_profile_id = o.id)))
    )
    and not exists (
      select 1 from public.recommendation_dismissals d
      where d.profile_id = me.id and d.target_kind = 'member' and d.target_id = o.id
    )
$$;

revoke all on function public.suggestion_member_ids() from public, anon;
grant execute on function public.suggestion_member_ids() to authenticated, service_role;

-- Other members' declared plans, only where member_cards lets the caller see them and the field's visibility allows it.
create or replace function public.member_plans(_ids uuid[])
returns table(profile_id uuid, activities text[], event_categories text[], destinations text, period_from date, period_to date)
language sql
stable
security definer
set search_path = public
as $$
  with visible as (
    select b.*, (mc.connection_state = 'connected') as connected
    from public.member_cards(_ids) mc
    join public.recommendation_briefs b on b.profile_id = mc.id
  ), allowed as (
    select v.*,
      coalesce(v.field_visibility ->> 'activities', 'private') = 'members' or (coalesce(v.field_visibility ->> 'activities', 'private') = 'connections' and v.connected) as show_activities,
      coalesce(v.field_visibility ->> 'event_categories', 'private') = 'members' or (coalesce(v.field_visibility ->> 'event_categories', 'private') = 'connections' and v.connected) as show_categories,
      coalesce(v.field_visibility ->> 'travel', 'private') = 'members' or (coalesce(v.field_visibility ->> 'travel', 'private') = 'connections' and v.connected) as show_travel
    from visible v
  )
  select a.profile_id,
    case when a.show_activities then a.activities else '{}' end,
    case when a.show_categories then a.event_categories else '{}' end,
    case when a.show_travel then a.destinations else '' end,
    case when a.show_travel then a.period_from end,
    case when a.show_travel then a.period_to end
  from allowed a
  where (a.show_activities and cardinality(a.activities) > 0)
     or (a.show_categories and cardinality(a.event_categories) > 0)
     or (a.show_travel and (a.destinations <> '' or a.period_from is not null))
$$;

revoke all on function public.member_plans(uuid[]) from public, anon;
grant execute on function public.member_plans(uuid[]) to authenticated, service_role;

do $do$
declare _def text; _new text;
begin
  select pg_get_functiondef(p.oid) into _def from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = 'export_my_data';
  if position('recommendation_dismissals' in _def) = 0 then
    _new := replace(_def, $a$('recommendation_briefs','profile_id'),$a$, $b$('recommendation_briefs','profile_id'), ('recommendation_dismissals','profile_id'),$b$);
    if _new = _def then raise exception 'export_my_data: table list not found'; end if;
    execute _new;
  end if;
end $do$;