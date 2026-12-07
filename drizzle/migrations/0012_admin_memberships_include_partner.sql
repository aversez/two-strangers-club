create or replace function public.admin_memberships()
returns table (profile_id uuid, plan_id uuid, plan_name text, billing_interval text, source text, current_period_end timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_staff(auth.uid()) then raise exception 'FORBIDDEN'; end if;
  return query
    with cur as (
      select s.profile_id, s.plan_id, pl.name, s.billing_interval, s.source, s.current_period_end
      from public.subscriptions s join public.membership_plans pl on pl.id = s.plan_id
      where s.status <> 'ended' and (s.current_period_end is null or s.current_period_end > now())
    )
    select cur.profile_id, cur.plan_id, cur.name, cur.billing_interval, cur.source, cur.current_period_end from cur
    union all
    select c.partner_profile_id, cur.plan_id, cur.name, cur.billing_interval, cur.source, cur.current_period_end
    from cur join public.couples c on c.primary_profile_id = cur.profile_id and c.status = 'active' and c.partner_profile_id is not null;
end $$;