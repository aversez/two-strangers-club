-- ============ 1. PLANS: publishable only when complete; per-plan limits ============
alter table public.membership_plans add column limits jsonb not null default '{}'::jsonb check (jsonb_typeof(limits) = 'object');
comment on column public.membership_plans.limits is 'Per-plan overrides of daily limits, keyed like platform_settings; a missing key means the club default.';
comment on column public.membership_plans.price_monthly_cents is '0 on a paid plan means the price is not set yet; such a plan cannot be offered.';
comment on column public.membership_plans.price_yearly_cents is '0 means yearly billing is not offered for this plan.';

-- Values that were never confirmed by the owner are cleared; paid couple plans become drafts.
update public.membership_plans set price_yearly_cents = 0, monthly_points = 0 where tier_rank > 0;
update public.membership_plans set price_monthly_cents = 0, is_active = false where audience = 'couple' and tier_rank > 0;
alter table public.membership_plans add constraint membership_plans_publishable check (tier_rank = 0 or not is_active or price_monthly_cents > 0);

create or replace function public.admin_save_plan(_id uuid, _data jsonb)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  _plan_id uuid := _id; _old public.membership_plans; _rank int; _k text; _v jsonb;
  _name text := trim(coalesce(_data ->> 'name', ''));
  _monthly int := coalesce((_data ->> 'price_monthly_cents')::int, 0);
  _yearly int := coalesce((_data ->> 'price_yearly_cents')::int, 0);
  _points int := coalesce((_data ->> 'monthly_points')::int, 0);
  _active boolean := coalesce((_data ->> 'is_active')::boolean, false);
  _tagline jsonb := coalesce(_data -> 'tagline', '{}'::jsonb);
  _benefits jsonb := coalesce(_data -> 'benefits', '{}'::jsonb);
  _limits jsonb := coalesce(_data -> 'limits', '{}'::jsonb);
begin
  if not public.is_staff(auth.uid()) then raise exception 'FORBIDDEN'; end if;
  if char_length(_name) not between 2 and 40 or _monthly < 0 or _yearly < 0 or _points < 0
     or jsonb_typeof(_tagline) <> 'object' or jsonb_typeof(_benefits) <> 'object' or jsonb_typeof(_limits) <> 'object' then
    raise exception 'PLAN_INVALID';
  end if;
  for _k, _v in select key, value from jsonb_each(_limits) loop
    if _k not in ('connections.daily_request_limit', 'messages.daily_request_limit') or jsonb_typeof(_v) <> 'number'
       or (_v #>> '{}')::numeric <> trunc((_v #>> '{}')::numeric) or (_v #>> '{}')::numeric not between 0 and 1000 then
      raise exception 'PLAN_INVALID';
    end if;
  end loop;
  if _plan_id is null then
    if coalesce(_data ->> 'slug', '') !~ '^[a-z][a-z0-9_]{1,40}$' or coalesce(_data ->> 'audience', '') not in ('individual','couple')
       or coalesce((_data ->> 'tier_rank')::int, 0) not between 1 and 20 then
      raise exception 'PLAN_INVALID';
    end if;
    _rank := (_data ->> 'tier_rank')::int;
  else
    select * into _old from public.membership_plans where id = _plan_id for update;
    if _old.id is null then raise exception 'PLAN_INVALID'; end if;
    _rank := _old.tier_rank;
    -- The base plan is what every member falls back to: it stays free and available.
    if _rank = 0 and (_monthly > 0 or _yearly > 0 or not _active) then raise exception 'PLAN_BASE_LOCKED'; end if;
  end if;
  -- A paid plan is offered only with a monthly price and at least one benefit in English.
  if _rank > 0 and _active and (_monthly <= 0 or coalesce(jsonb_array_length(case when jsonb_typeof(_benefits -> 'en') = 'array' then _benefits -> 'en' end), 0) = 0) then
    raise exception 'PLAN_INCOMPLETE';
  end if;
  if _plan_id is null then
    begin
      insert into public.membership_plans (slug, name, audience, tier_rank, tagline, benefits, price_monthly_cents, price_yearly_cents, monthly_points, is_active, limits)
        values (_data ->> 'slug', _name, (_data ->> 'audience')::public.account_type, _rank, _tagline, _benefits, _monthly, _yearly, _points, _active, _limits)
        returning id into _plan_id;
    exception when unique_violation then raise exception 'PLAN_DUPLICATE';
    end;
  else
    update public.membership_plans set name = _name, tagline = _tagline, benefits = _benefits, price_monthly_cents = _monthly,
      price_yearly_cents = _yearly, monthly_points = _points, is_active = _active, limits = _limits
    where id = _plan_id;
  end if;
  return _plan_id;
end $$;

-- The plan an entity (member or couple) holds now; the free base plan when no subscription is running.
create or replace function public.entity_plan_id(_entity uuid)
returns uuid language sql stable security definer set search_path = public as $$
  select coalesce(
    (select s.plan_id from public.subscriptions s where s.profile_id = _entity and s.status <> 'ended'
       and (s.current_period_end is null or s.current_period_end > now()) limit 1),
    (select b.id from public.membership_plans b join public.profiles p on p.account_type = b.audience where p.id = _entity and b.tier_rank = 0))
$$;

-- A daily limit for the signed-in member: their plan's own value when it has one, otherwise the club default.
create or replace function public.plan_limit(_key text, _default int)
returns int language sql stable security definer set search_path = public as $$
  select coalesce(
    (select (pl.limits ->> _key)::int from public.membership_plans pl where pl.id = public.entity_plan_id(public.my_entity_id())),
    public.setting_int(_key, _default))
$$;
revoke execute on function public.entity_plan_id(uuid) from public, anon, authenticated;
revoke execute on function public.plan_limit(text, int) from public, anon, authenticated;
grant execute on function public.entity_plan_id(uuid) to service_role;
grant execute on function public.plan_limit(text, int) to service_role;

-- The two daily limits now read the member's plan first.
do $$
declare _r record; _def text; _new text;
begin
  for _r in
    select p.oid, k.key from pg_proc p
    join (values ('send_connection_request', 'connections.daily_request_limit'), ('start_conversation', 'messages.daily_request_limit')) k(fn, key) on k.fn = p.proname
    where p.pronamespace = 'public'::regnamespace
  loop
    _def := pg_get_functiondef(_r.oid);
    _new := replace(_def, 'setting_int(''' || _r.key || '''', 'plan_limit(''' || _r.key || '''');
    if _new = _def then raise exception 'limit % not found in %', _r.key, _r.oid::regprocedure; end if;
    execute _new;
  end loop;
end $$;

-- ============ 2. NOTIFICATION PREFERENCE FOR MEMBERSHIP ============
alter table public.notification_preferences drop constraint if exists notification_preferences_type_check;
alter table public.notification_preferences add constraint notification_preferences_type_check
  check (type in ('connection_request','connection_accepted','message','post_reaction','post_comment','mention','follow','event','membership'));

-- ============ 3. PAYMENTS ============
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  -- kept without the member link after an account is deleted (accounting records)
  profile_id uuid references public.profiles(id) on delete set null,
  purpose text not null check (purpose in ('membership','event_booking')),
  plan_id uuid references public.membership_plans(id),
  billing_interval text check (billing_interval in ('month','year')),
  booking_id uuid references public.event_bookings(id) on delete set null,
  event_id uuid references public.events(id) on delete set null,
  description text not null check (char_length(description) between 1 and 160),
  amount_cents int not null check (amount_cents > 0),
  currency text not null default 'EUR' check (currency = 'EUR'),
  status text not null default 'initiated' check (status in ('initiated','succeeded','failed','cancelled','refunded')),
  provider text not null default 'manual' check (provider in ('manual','stripe')),
  provider_ref text,
  idempotency_key text not null unique check (char_length(idempotency_key) between 8 and 120),
  is_demo boolean not null default false,
  created_by uuid,
  settled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (purpose <> 'membership' or (plan_id is not null and billing_interval is not null))
);
create unique index payments_provider_ref_idx on public.payments (provider, provider_ref) where provider_ref is not null;
create unique index payments_one_open_per_booking on public.payments (booking_id) where status = 'initiated';
create unique index payments_one_open_plan_per_member on public.payments (profile_id) where status = 'initiated' and purpose = 'membership';
create index payments_profile_idx on public.payments (profile_id);
create index payments_created_idx on public.payments (created_at desc);
grant select on public.payments to authenticated;
grant all on public.payments to service_role;
alter table public.payments enable row level security;
create policy "Members read own payments" on public.payments for select to authenticated using (profile_id = public.my_entity_id());
create policy "Staff read payments" on public.payments for select to authenticated using (public.is_staff(auth.uid()));
create trigger payments_updated before update on public.payments for each row execute function public.set_updated_at();

-- Every status change, once. event_ref is the provider's message id: the same message is never applied twice.
create table public.payment_events (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null references public.payments(id) on delete cascade,
  from_status text,
  to_status text not null,
  event_ref text unique,
  actor_id uuid,
  created_at timestamptz not null default now()
);
create index payment_events_payment_idx on public.payment_events (payment_id, created_at);
grant select on public.payment_events to authenticated;
grant all on public.payment_events to service_role;
alter table public.payment_events enable row level security;
create policy "Staff read payment events" on public.payment_events for select to authenticated using (public.is_staff(auth.uid()));

alter table public.subscriptions add column payment_id uuid references public.payments(id) on delete set null;
create index subscriptions_payment_idx on public.subscriptions (payment_id);

-- The only place a payment changes state. Called by the team's actions now and by the payment provider's messages later.
create or replace function public.payment_transition(_payment_id uuid, _to text, _event_ref text default null)
returns text language plpgsql security definer set search_path = public as $$
declare _p public.payments; _b public.event_bookings; _starts timestamptz;
begin
  select * into _p from public.payments where id = _payment_id for update;
  if _p.id is null then raise exception 'PAYMENT_NOT_FOUND'; end if;
  if _event_ref is not null and exists (select 1 from public.payment_events where event_ref = _event_ref) then return _p.status; end if;
  if _p.status = _to then return _p.status; end if;
  if not ((_p.status = 'initiated' and _to in ('succeeded','failed','cancelled')) or (_p.status = 'succeeded' and _to = 'refunded')) then
    raise exception 'PAYMENT_STATE_INVALID';
  end if;
  update public.payments set status = _to, settled_at = case when _to = 'succeeded' then now() else settled_at end where id = _payment_id;
  insert into public.payment_events (payment_id, from_status, to_status, event_ref, actor_id) values (_payment_id, _p.status, _to, _event_ref, auth.uid());
  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
    values (auth.uid(), 'payment_' || _to, 'payments', _payment_id::text,
      jsonb_build_object('from', _p.status, 'purpose', _p.purpose, 'amount_cents', _p.amount_cents, 'provider', _p.provider));

  if _p.purpose = 'membership' and _p.profile_id is not null then
    if _to = 'succeeded' then
      update public.subscriptions set status = 'ended', ended_at = now() where profile_id = _p.profile_id and status <> 'ended';
      insert into public.subscriptions (profile_id, plan_id, billing_interval, source, current_period_end, granted_by, payment_id)
        values (_p.profile_id, _p.plan_id, _p.billing_interval, 'payment',
          now() + case when _p.billing_interval = 'year' then interval '1 year' else interval '1 month' end, auth.uid(), _p.id);
      perform public.notify(_p.profile_id, 'membership_changed', 'membership', null, 'membership', _p.plan_id, _p.description);
    elsif _to = 'refunded' then
      update public.subscriptions set status = 'ended', ended_at = now() where payment_id = _p.id and status <> 'ended';
      perform public.notify(_p.profile_id, 'payment_refunded', 'membership', null, 'membership', _p.plan_id, _p.description);
    end if;
  elsif _p.purpose = 'event_booking' and _p.booking_id is not null then
    select * into _b from public.event_bookings where id = _p.booking_id for update;
    if _to = 'succeeded' and _b.status = 'awaiting_payment' then
      update public.event_bookings set status = 'confirmed', decided_by = auth.uid(), ticket_code = coalesce(ticket_code, public.new_ticket_code()) where id = _b.id;
      perform public.notify(_b.profile_id, 'booking_confirmed', 'event', null, 'event', _b.event_id, _p.description);
    elsif _to = 'refunded' then
      select starts_at into _starts from public.events where id = _b.event_id;
      if _b.status = 'confirmed' and _b.checked_in_at is null and _starts > now() then
        update public.event_bookings set status = 'cancelled', ticket_code = null, decided_by = auth.uid() where id = _b.id;
        perform public.promote_waitlist(_b.event_id);
      end if;
      perform public.notify(_b.profile_id, 'payment_refunded', 'event', null, 'event', _b.event_id, _p.description);
    end if;
  end if;
  return _to;
end $$;
revoke execute on function public.payment_transition(uuid, text, text) from public, anon, authenticated;
grant execute on function public.payment_transition(uuid, text, text) to service_role;

-- A paid booking always has its payment record: opened when a place is reserved, settled when the booking is confirmed or dropped.
create or replace function public.sync_booking_payment() returns trigger language plpgsql security definer set search_path = public as $$
declare _e public.events; _open uuid; _id uuid;
begin
  if tg_op = 'UPDATE' and new.status = old.status then return new; end if;
  select * into _e from public.events where id = new.event_id;
  if _e.id is null or _e.price_cents <= 0 then return new; end if;
  select id into _open from public.payments where booking_id = new.id and status = 'initiated';
  if new.status = 'awaiting_payment' then
    if _open is null then
      insert into public.payments (profile_id, purpose, booking_id, event_id, description, amount_cents, idempotency_key, is_demo, created_by)
        values (new.profile_id, 'event_booking', new.id, new.event_id, _e.title, _e.price_cents * new.seats,
          'booking:' || new.id || ':' || (select count(*) from public.payments where booking_id = new.id), _e.is_demo, auth.uid())
        returning id into _id;
      insert into public.payment_events (payment_id, from_status, to_status, actor_id) values (_id, null, 'initiated', auth.uid());
    end if;
  elsif new.status = 'confirmed' and tg_op = 'UPDATE' and old.status = 'awaiting_payment' then
    if _open is not null then
      perform public.payment_transition(_open, 'succeeded');
    elsif not exists (select 1 from public.payments where booking_id = new.id and status = 'succeeded') then
      insert into public.payments (profile_id, purpose, booking_id, event_id, description, amount_cents, status, settled_at, idempotency_key, is_demo, created_by)
        values (new.profile_id, 'event_booking', new.id, new.event_id, _e.title, _e.price_cents * new.seats, 'succeeded', now(),
          'booking:' || new.id || ':' || (select count(*) from public.payments where booking_id = new.id), _e.is_demo, auth.uid())
        returning id into _id;
      insert into public.payment_events (payment_id, from_status, to_status, actor_id) values (_id, null, 'succeeded', auth.uid());
    end if;
  elsif new.status in ('cancelled','declined') and _open is not null then
    perform public.payment_transition(_open, 'cancelled');
  end if;
  return new;
end $$;
create trigger event_bookings_payment after insert or update of status on public.event_bookings for each row execute function public.sync_booking_payment();

-- Bookings that were already waiting for payment get their record too.
insert into public.payments (profile_id, purpose, booking_id, event_id, description, amount_cents, idempotency_key, is_demo)
  select b.profile_id, 'event_booking', b.id, b.event_id, e.title, e.price_cents * b.seats, 'booking:' || b.id || ':0', e.is_demo
  from public.event_bookings b join public.events e on e.id = b.event_id
  where b.status = 'awaiting_payment' and e.price_cents > 0;

create or replace function public.my_payments()
returns table (id uuid, created_at timestamptz, purpose text, description text, billing_interval text, amount_cents int, status text, settled_at timestamptz, is_demo boolean)
language sql stable security definer set search_path = public as $$
  select p.id, p.created_at, p.purpose, p.description, p.billing_interval, p.amount_cents, p.status, p.settled_at, p.is_demo
  from public.payments p where auth.uid() is not null and p.profile_id = public.my_entity_id()
  order by p.created_at desc limit 200
$$;

create or replace function public.admin_payments()
returns table (id uuid, created_at timestamptz, profile_id uuid, member_name text, purpose text, description text, billing_interval text,
  amount_cents int, status text, provider text, settled_at timestamptz, is_demo boolean)
language plpgsql stable security definer set search_path = public as $$
begin
  if not (public.is_staff(auth.uid()) or public.is_event_manager(auth.uid())) then raise exception 'FORBIDDEN'; end if;
  return query
    select p.id, p.created_at, p.profile_id, case when p.profile_id is null then null else public.entity_name(p.profile_id) end, p.purpose, p.description,
      p.billing_interval, p.amount_cents, p.status, p.provider, p.settled_at, p.is_demo
    from public.payments p
    where public.is_staff(auth.uid()) or p.purpose = 'event_booking'
    order by p.created_at desc limit 500;
end $$;

-- The team opens a payment for a plan (paid outside the app until online checkout is connected).
create or replace function public.admin_start_plan_payment(_profile_id uuid, _plan_id uuid, _interval text, _idempotency_key text)
returns uuid language plpgsql security definer set search_path = public as $$
declare _entity uuid; _type public.account_type; _demo boolean; _plan public.membership_plans; _amount int; _id uuid;
begin
  if not public.is_staff(auth.uid()) then raise exception 'FORBIDDEN'; end if;
  if _interval not in ('month','year') or char_length(coalesce(_idempotency_key, '')) not between 8 and 120 then raise exception 'PAYMENT_INVALID'; end if;
  select id into _id from public.payments where idempotency_key = _idempotency_key;
  if _id is not null then return _id; end if;
  select coalesce((select c.primary_profile_id from public.couples c where c.partner_profile_id = _profile_id and c.status = 'active' limit 1), _profile_id) into _entity;
  select p.account_type, p.is_demo into _type, _demo from public.profiles p where p.id = _entity;
  select * into _plan from public.membership_plans where id = _plan_id;
  if _type is null or _plan.id is null then raise exception 'PLAN_INVALID'; end if;
  if _plan.audience <> _type then raise exception 'PLAN_WRONG_AUDIENCE'; end if;
  _amount := case when _interval = 'year' then _plan.price_yearly_cents else _plan.price_monthly_cents end;
  if _plan.tier_rank = 0 or not _plan.is_active or _amount <= 0 then raise exception 'PLAN_INCOMPLETE'; end if;
  begin
    insert into public.payments (profile_id, purpose, plan_id, billing_interval, description, amount_cents, idempotency_key, is_demo, created_by)
      values (_entity, 'membership', _plan.id, _interval, _plan.name, _amount, _idempotency_key, _demo, auth.uid())
      returning id into _id;
  exception when unique_violation then raise exception 'PAYMENT_ALREADY_OPEN';
  end;
  insert into public.payment_events (payment_id, from_status, to_status, actor_id) values (_id, null, 'initiated', auth.uid());
  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
    values (auth.uid(), 'payment_initiated', 'payments', _id::text, jsonb_build_object('purpose', 'membership', 'plan_id', _plan.id, 'interval', _interval, 'amount_cents', _amount));
  return _id;
end $$;

-- The team settles a payment that was handled outside the app. Payments run by a provider are settled by the provider only.
create or replace function public.admin_settle_payment(_payment_id uuid, _action text)
returns text language plpgsql security definer set search_path = public as $$
declare _p public.payments; _to text;
begin
  select * into _p from public.payments where id = _payment_id;
  if _p.id is null then raise exception 'PAYMENT_NOT_FOUND'; end if;
  if not (public.is_staff(auth.uid()) or (_p.purpose = 'event_booking' and public.is_event_manager(auth.uid()))) then raise exception 'FORBIDDEN'; end if;
  if _p.provider <> 'manual' then raise exception 'PAYMENT_PROVIDER_MANAGED'; end if;
  _to := case _action when 'paid' then 'succeeded' when 'failed' then 'failed' when 'cancel' then 'cancelled' when 'refund' then 'refunded' end;
  if _to is null then raise exception 'PAYMENT_INVALID'; end if;
  if _p.status = _to then raise exception 'PAYMENT_STATE_INVALID'; end if;
  return public.payment_transition(_payment_id, _to);
end $$;

-- ============ 4. MEMBERSHIP LIFECYCLE ============
create or replace function public.admin_set_membership(_profile_id uuid, _plan_id uuid, _until timestamptz, _note text)
returns void language plpgsql security definer set search_path = public as $$
declare _entity uuid; _type public.account_type; _plan public.membership_plans;
begin
  if not public.is_staff(auth.uid()) then raise exception 'FORBIDDEN'; end if;
  select coalesce((select c.primary_profile_id from public.couples c where c.partner_profile_id = _profile_id and c.status = 'active' limit 1), _profile_id) into _entity;
  select p.account_type into _type from public.profiles p where p.id = _entity;
  select * into _plan from public.membership_plans where id = _plan_id;
  if _type is null or _plan.id is null then raise exception 'PLAN_INVALID'; end if;
  if _plan.audience <> _type then raise exception 'PLAN_WRONG_AUDIENCE'; end if;
  if _until is not null and _until <= now() then raise exception 'PLAN_INVALID'; end if;
  update public.subscriptions set status = 'ended', ended_at = now() where profile_id = _entity and status <> 'ended';
  if _plan.tier_rank > 0 then
    insert into public.subscriptions (profile_id, plan_id, billing_interval, source, current_period_end, granted_by, note)
      values (_entity, _plan.id, 'complimentary', 'staff', _until, auth.uid(), nullif(trim(coalesce(_note, '')), ''));
  end if;
  perform public.notify(_entity, 'membership_changed', 'membership', null, 'membership', _plan.id, _plan.name);
end $$;

-- A member stops their plan: at once when it has no end date, otherwise it simply does not continue after the end date.
create or replace function public.cancel_my_membership()
returns text language plpgsql security definer set search_path = public as $$
declare _s public.subscriptions; _result text;
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED'; end if;
  select * into _s from public.subscriptions where profile_id = public.my_entity_id() and status <> 'ended'
    and (current_period_end is null or current_period_end > now()) for update;
  if _s.id is null then raise exception 'MEMBERSHIP_NOT_FOUND'; end if;
  if _s.current_period_end is null then
    update public.subscriptions set status = 'ended', ended_at = now() where id = _s.id;
    _result := 'ended';
  else
    update public.subscriptions set cancel_at_period_end = true where id = _s.id;
    _result := 'ends_later';
  end if;
  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
    values (auth.uid(), 'membership_cancelled', 'subscriptions', _s.id::text, jsonb_build_object('plan_id', _s.plan_id, 'result', _result));
  return _result;
end $$;

create or replace function public.resume_my_membership()
returns void language plpgsql security definer set search_path = public as $$
declare _id uuid;
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED'; end if;
  update public.subscriptions set cancel_at_period_end = false
    where profile_id = public.my_entity_id() and status <> 'ended' and cancel_at_period_end and current_period_end > now()
    returning id into _id;
  if _id is null then raise exception 'MEMBERSHIP_NOT_FOUND'; end if;
  insert into public.audit_logs (actor_id, action, entity, entity_id, details) values (auth.uid(), 'membership_resumed', 'subscriptions', _id::text, '{}'::jsonb);
end $$;

drop function public.admin_memberships();
create function public.admin_memberships()
returns table (profile_id uuid, plan_id uuid, plan_name text, billing_interval text, source text, current_period_end timestamptz, cancel_at_period_end boolean)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_staff(auth.uid()) then raise exception 'FORBIDDEN'; end if;
  return query
    with cur as (
      select s.profile_id, s.plan_id, pl.name, s.billing_interval, s.source, s.current_period_end, s.cancel_at_period_end
      from public.subscriptions s join public.membership_plans pl on pl.id = s.plan_id
      where s.status <> 'ended' and (s.current_period_end is null or s.current_period_end > now())
    )
    select cur.profile_id, cur.plan_id, cur.name, cur.billing_interval, cur.source, cur.current_period_end, cur.cancel_at_period_end from cur
    union all
    select c.partner_profile_id, cur.plan_id, cur.name, cur.billing_interval, cur.source, cur.current_period_end, cur.cancel_at_period_end
    from cur join public.couples c on c.primary_profile_id = cur.profile_id and c.status = 'active' and c.partner_profile_id is not null;
end $$;

-- ============ 5. CONSENT HISTORY ============
create table public.consent_records (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  document text not null check (document in ('terms','privacy','guidelines')),
  version text not null check (char_length(version) between 1 and 40),
  action text not null default 'accepted' check (action in ('accepted','withdrawn')),
  created_at timestamptz not null default now()
);
create index consent_records_profile_idx on public.consent_records (profile_id, document, created_at desc);
grant select on public.consent_records to authenticated;
grant all on public.consent_records to service_role;
alter table public.consent_records enable row level security;
create policy "Members read own consent history" on public.consent_records for select to authenticated using (profile_id = auth.uid());
create policy "Staff read consent history" on public.consent_records for select to authenticated using (public.is_staff(auth.uid()));

insert into public.platform_settings (key, value, description) values
  ('legal.versions', '{"terms":"draft-1","privacy":"draft-1","guidelines":"draft-1"}',
   'Version label of each legal text. Change a label when its text changes; members are then asked to accept the new version.')
  on conflict (key) do nothing;

create or replace function public.legal_version(_document text)
returns text language sql stable security definer set search_path = public as $$
  select coalesce((select value ->> _document from public.platform_settings where key = 'legal.versions'), 'draft-1')
$$;
revoke execute on function public.legal_version(text) from public, anon;
grant execute on function public.legal_version(text) to authenticated, service_role;

create or replace function public.record_first_consent() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.terms_accepted_at is not null and (tg_op = 'INSERT' or old.terms_accepted_at is null) then
    insert into public.consent_records (profile_id, document, version) values (new.profile_id, 'terms', public.legal_version('terms'));
  end if;
  if new.privacy_accepted_at is not null and (tg_op = 'INSERT' or old.privacy_accepted_at is null) then
    insert into public.consent_records (profile_id, document, version) values (new.profile_id, 'privacy', public.legal_version('privacy'));
  end if;
  if new.guidelines_accepted_at is not null and (tg_op = 'INSERT' or old.guidelines_accepted_at is null) then
    insert into public.consent_records (profile_id, document, version) values (new.profile_id, 'guidelines', public.legal_version('guidelines'));
  end if;
  return new;
end $$;
create trigger profile_private_consent after insert or update on public.profile_private for each row execute function public.record_first_consent();

-- Acceptances given before this history existed.
insert into public.consent_records (profile_id, document, version, created_at)
  select pp.profile_id, d.document, 'draft-1', d.accepted_at
  from public.profile_private pp
  cross join lateral (values ('terms', pp.terms_accepted_at), ('privacy', pp.privacy_accepted_at), ('guidelines', pp.guidelines_accepted_at)) d(document, accepted_at)
  join public.profiles p on p.id = pp.profile_id and not p.is_demo
  where d.accepted_at is not null;

-- A member accepts the current version of documents they have not accepted in that version yet.
create or replace function public.accept_documents(_documents text[])
returns int language plpgsql security definer set search_path = public as $$
declare _uid uuid := auth.uid(); _doc text; _count int := 0;
begin
  if _uid is null then raise exception 'NOT_AUTHENTICATED'; end if;
  foreach _doc in array coalesce(_documents, '{}') loop
    if _doc not in ('terms','privacy','guidelines') then raise exception 'CONSENT_INVALID'; end if;
    if public.legal_version(_doc) is distinct from (select c.version from public.consent_records c
        where c.profile_id = _uid and c.document = _doc and c.action = 'accepted' order by c.created_at desc limit 1) then
      insert into public.consent_records (profile_id, document, version) values (_uid, _doc, public.legal_version(_doc));
      _count := _count + 1;
    end if;
  end loop;
  return _count;
end $$;

-- ============ 6. PERSONAL DATA EXPORT AND ACCOUNT DELETION ============
create or replace function public.export_my_data()
returns jsonb language plpgsql security definer set search_path = public as $$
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
    ('event_bookings','profile_id'), ('subscriptions','profile_id'), ('payments','profile_id'), ('push_tokens','profile_id')
  ) t(tbl, col) loop
    -- device registration secrets are never exported
    execute format('select coalesce(jsonb_agg(to_jsonb(t) - ''token''), ''[]''::jsonb) from public.%I t where t.%I = any($1)', _r.tbl, _r.col)
      using _ids into _rows;
    _out := _out || jsonb_build_object(_r.tbl || '.' || _r.col, _rows);
  end loop;
  insert into public.audit_logs (actor_id, action, entity, entity_id, details) values (_uid, 'data_exported', 'profiles', _uid::text, '{}'::jsonb);
  return _out;
end $$;

-- Runs right before the sign-in account is removed: frees places, ends the plan and returns what the server must clean up.
create or replace function public.prepare_account_deletion()
returns jsonb language plpgsql security definer set search_path = public as $$
declare _uid uuid := auth.uid(); _entity uuid := public.my_entity_id(); _owns boolean; _event uuid; _convs jsonb; _type public.account_type;
begin
  if _uid is null then raise exception 'NOT_AUTHENTICATED'; end if;
  if public.has_role(_uid, 'super_admin') and (select count(*) from public.user_roles where role = 'super_admin') <= 1 then
    raise exception 'ACCOUNT_LAST_OWNER';
  end if;
  _owns := (_entity = _uid);
  select account_type into _type from public.profiles where id = _uid;
  select coalesce(jsonb_agg(distinct conversation_id), '[]'::jsonb) into _convs from public.conversation_participants where profile_id in (_uid, _entity);
  if _owns then
    for _event in
      update public.event_bookings b set status = 'cancelled', ticket_code = null
      where b.profile_id = _uid and b.status in ('applied','waitlisted','awaiting_payment','confirmed') and b.checked_in_at is null
        and exists (select 1 from public.events e where e.id = b.event_id and e.starts_at > now())
      returning b.event_id
    loop
      perform public.promote_waitlist(_event);
    end loop;
    update public.subscriptions set status = 'ended', ended_at = now() where profile_id = _uid and status <> 'ended';
    -- the shared couple profile goes with its owner; the partner keeps a personal account
    update public.profiles set account_type = 'individual'
      where id in (select c.partner_profile_id from public.couples c where c.primary_profile_id = _uid and c.partner_profile_id is not null);
  end if;
  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
    values (null, 'account_deleted', 'profiles', null, jsonb_build_object('account_type', _type, 'owned_shared_profile', _owns));
  return jsonb_build_object('conversation_ids', _convs);
end $$;

revoke execute on function public.my_payments() from public, anon;
revoke execute on function public.admin_payments() from public, anon;
revoke execute on function public.admin_start_plan_payment(uuid, uuid, text, text) from public, anon;
revoke execute on function public.admin_settle_payment(uuid, text) from public, anon;
revoke execute on function public.cancel_my_membership() from public, anon;
revoke execute on function public.resume_my_membership() from public, anon;
revoke execute on function public.admin_memberships() from public, anon;
revoke execute on function public.accept_documents(text[]) from public, anon;
revoke execute on function public.export_my_data() from public, anon;
revoke execute on function public.prepare_account_deletion() from public, anon;
revoke execute on function public.sync_booking_payment() from public, anon, authenticated;
revoke execute on function public.record_first_consent() from public, anon, authenticated;
grant execute on function public.my_payments() to authenticated, service_role;
grant execute on function public.admin_payments() to authenticated, service_role;
grant execute on function public.admin_start_plan_payment(uuid, uuid, text, text) to authenticated, service_role;
grant execute on function public.admin_settle_payment(uuid, text) to authenticated, service_role;
grant execute on function public.cancel_my_membership() to authenticated, service_role;
grant execute on function public.resume_my_membership() to authenticated, service_role;
grant execute on function public.admin_memberships() to authenticated, service_role;
grant execute on function public.accept_documents(text[]) to authenticated, service_role;
grant execute on function public.export_my_data() to authenticated, service_role;
grant execute on function public.prepare_account_deletion() to authenticated, service_role;