
-- ============ ENUMS ============
create type public.app_role as enum ('super_admin','admin','moderator','event_manager','partner','support_agent','member');
create type public.account_type as enum ('individual','couple');
create type public.membership_status as enum ('application_submitted','verification_pending','under_review','approved','rejected','suspended');
create type public.visibility_level as enum ('members','compatible','connections','private');
create type public.connection_request_status as enum ('pending','info_requested','accepted','declined','ignored','withdrawn');
create type public.couple_status as enum ('pending','active','dissolved');

-- ============ SHARED TRIGGER FN ============
create or replace function public.set_updated_at() returns trigger language plpgsql set search_path = public as $$
begin new.updated_at = now(); return new; end $$;

-- ============ ROLES ============
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null,
  created_at timestamptz not null default now(),
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;
create or replace function public.is_staff(_user_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role in ('admin','super_admin'))
$$;
create policy "Users read own roles" on public.user_roles for select to authenticated using (user_id = auth.uid());
create policy "Staff read all roles" on public.user_roles for select to authenticated using (public.is_staff(auth.uid()));

-- ============ PLATFORM SETTINGS ============
create table public.platform_settings (
  key text primary key,
  value jsonb not null,
  description text,
  updated_at timestamptz not null default now()
);
grant select, update on public.platform_settings to authenticated;
grant all on public.platform_settings to service_role;
alter table public.platform_settings enable row level security;
create policy "Members read settings" on public.platform_settings for select to authenticated using (true);
create policy "Staff update settings" on public.platform_settings for update to authenticated
  using (public.is_staff(auth.uid())) with check (public.is_staff(auth.uid()));
create trigger platform_settings_updated before update on public.platform_settings for each row execute function public.set_updated_at();

create or replace function public.setting_bool(_key text, _default boolean)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select (value #>> '{}')::boolean from public.platform_settings where key = _key), _default)
$$;
create or replace function public.setting_int(_key text, _default int)
returns int language sql stable security definer set search_path = public as $$
  select coalesce((select (value #>> '{}')::int from public.platform_settings where key = _key), _default)
$$;

insert into public.platform_settings (key, value, description) values
  ('verification.manual_approval', 'false', 'When on, new members wait for an administrator before they are approved.'),
  ('demo.enabled', 'true', 'Shows fictional demo members and demo introductions.'),
  ('connections.daily_request_limit', '5', 'Maximum connection requests a member can send in 24 hours.'),
  ('connections.intro_min_length', '20', 'Minimum characters in a connection introduction.'),
  ('connections.decline_cooldown_days', '30', 'Days before a declined member can be asked again.'),
  ('matching.weights', '{"intentions":30,"interests":25,"values":15,"travel":10,"lifestyle":8,"languages":7,"location":5}', 'Weights of the explainable matching score (sum 100).'),
  ('matching.min_signals', '3', 'Minimum comparable categories before a compatibility percentage is shown.');

-- ============ AUDIT LOG ============
create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid,
  action text not null,
  entity text not null,
  entity_id text,
  details jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index audit_logs_created_idx on public.audit_logs (created_at desc);
create index audit_logs_entity_idx on public.audit_logs (entity, entity_id);
grant select on public.audit_logs to authenticated;
grant all on public.audit_logs to service_role;
alter table public.audit_logs enable row level security;
create policy "Staff read audit log" on public.audit_logs for select to authenticated using (public.is_staff(auth.uid()));

create or replace function public.audit_row_change() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (auth.uid(), lower(tg_op), tg_table_name, coalesce(to_jsonb(new)->>'id', to_jsonb(new)->>'key'),
          jsonb_build_object('old', to_jsonb(old), 'new', to_jsonb(new)));
  return new;
end $$;
create trigger platform_settings_audit after update on public.platform_settings for each row execute function public.audit_row_change();

-- ============ STAFF INVITES (role granted on sign-up) ============
create table public.staff_invites (
  email text primary key,
  role public.app_role not null,
  created_at timestamptz not null default now()
);
grant all on public.staff_invites to service_role;
alter table public.staff_invites enable row level security;

-- ============ PROFILES ============
create table public.profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references auth.users(id) on delete cascade,
  account_type public.account_type not null default 'individual',
  display_name text not null default '' check (char_length(display_name) <= 60),
  gender text,
  city text check (char_length(city) <= 80),
  country text check (char_length(country) <= 2),
  languages text[] not null default '{}',
  profession text check (char_length(profession) <= 80),
  bio text check (char_length(bio) <= 1200),
  relationship_status text,
  personality text[] not null default '{}',
  interests text[] not null default '{}',
  lifestyle text[] not null default '{}',
  travel_styles text[] not null default '{}',
  personal_values text[] not null default '{}',
  intentions text[] not null default '{}',
  avatar_url text,
  photos text[] not null default '{}',
  visibility public.visibility_level not null default 'members',
  field_visibility jsonb not null default '{}',
  preferred_locale text not null default 'en' check (preferred_locale in ('en','de','ro')),
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index profiles_country_idx on public.profiles (country);
create index profiles_is_demo_idx on public.profiles (is_demo);
grant select on public.profiles to authenticated;
grant update (account_type, display_name, gender, city, country, languages, profession, bio, relationship_status,
  personality, interests, lifestyle, travel_styles, personal_values, intentions, avatar_url, photos,
  visibility, field_visibility, preferred_locale) on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;
create policy "Members read own profile" on public.profiles for select to authenticated using (id = auth.uid());
create policy "Staff read all profiles" on public.profiles for select to authenticated using (public.is_staff(auth.uid()));
create policy "Members update own profile" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
create trigger profiles_updated before update on public.profiles for each row execute function public.set_updated_at();

-- ============ PRIVATE DETAILS ============
create table public.profile_private (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  date_of_birth date,
  phone text,
  terms_accepted_at timestamptz,
  privacy_accepted_at timestamptz,
  guidelines_accepted_at timestamptz,
  updated_at timestamptz not null default now()
);
grant select on public.profile_private to authenticated;
grant all on public.profile_private to service_role;
alter table public.profile_private enable row level security;
create policy "Members read own private details" on public.profile_private for select to authenticated using (profile_id = auth.uid());
create policy "Staff read private details" on public.profile_private for select to authenticated using (public.is_staff(auth.uid()));
create trigger profile_private_updated before update on public.profile_private for each row execute function public.set_updated_at();

create or replace function public.enforce_adult() returns trigger language plpgsql set search_path = public as $$
begin
  if new.date_of_birth is not null and new.date_of_birth > (current_date - interval '18 years') then
    raise exception 'MEMBER_MUST_BE_ADULT';
  end if;
  return new;
end $$;
create trigger profile_private_adult before insert or update on public.profile_private for each row execute function public.enforce_adult();

-- ============ MEMBER STATUS ============
create table public.member_status (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  status public.membership_status not null default 'application_submitted',
  onboarding_completed_at timestamptz,
  reviewed_by uuid,
  review_note text,
  updated_at timestamptz not null default now()
);
create index member_status_status_idx on public.member_status (status);
grant select on public.member_status to authenticated;
grant all on public.member_status to service_role;
alter table public.member_status enable row level security;
create policy "Members read own status" on public.member_status for select to authenticated using (profile_id = auth.uid());
create policy "Staff read all status" on public.member_status for select to authenticated using (public.is_staff(auth.uid()));
create trigger member_status_updated before update on public.member_status for each row execute function public.set_updated_at();

create or replace function public.is_approved(_profile_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.member_status where profile_id = _profile_id and status = 'approved')
$$;

-- ============ COUPLES ============
create table public.couples (
  id uuid primary key default gen_random_uuid(),
  primary_profile_id uuid not null unique references public.profiles(id) on delete cascade,
  partner_profile_id uuid unique references public.profiles(id) on delete set null,
  display_name text not null check (char_length(display_name) between 1 and 80),
  bio text check (char_length(bio) <= 1200),
  invite_code text not null unique,
  status public.couple_status not null default 'pending',
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (partner_profile_id is null or partner_profile_id <> primary_profile_id)
);
grant select on public.couples to authenticated;
grant update (display_name, bio) on public.couples to authenticated;
grant all on public.couples to service_role;
alter table public.couples enable row level security;
create policy "Partners read own couple" on public.couples for select to authenticated
  using (primary_profile_id = auth.uid() or partner_profile_id = auth.uid());
create policy "Staff read couples" on public.couples for select to authenticated using (public.is_staff(auth.uid()));
create policy "Partners update own couple" on public.couples for update to authenticated
  using (primary_profile_id = auth.uid() or partner_profile_id = auth.uid())
  with check (primary_profile_id = auth.uid() or partner_profile_id = auth.uid());
create trigger couples_updated before update on public.couples for each row execute function public.set_updated_at();

-- A couple acts as one member towards others: the partner acts as the couple's primary profile.
create or replace function public.my_entity_id()
returns uuid language sql stable security definer set search_path = public as $$
  select coalesce(
    (select c.primary_profile_id from public.couples c where c.partner_profile_id = auth.uid() and c.status = 'active'),
    auth.uid())
$$;

-- ============ DISCOVERY PREFERENCES ============
create table public.discovery_preferences (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  account_types public.account_type[] not null default array['individual','couple']::public.account_type[],
  min_age int not null default 18 check (min_age >= 18),
  max_age int not null default 99 check (max_age <= 120),
  same_country_only boolean not null default false,
  updated_at timestamptz not null default now(),
  check (min_age <= max_age)
);
grant select, update on public.discovery_preferences to authenticated;
grant all on public.discovery_preferences to service_role;
alter table public.discovery_preferences enable row level security;
create policy "Members read own preferences" on public.discovery_preferences for select to authenticated using (profile_id = public.my_entity_id());
create policy "Members update own preferences" on public.discovery_preferences for update to authenticated
  using (profile_id = public.my_entity_id()) with check (profile_id = public.my_entity_id());
create trigger discovery_preferences_updated before update on public.discovery_preferences for each row execute function public.set_updated_at();

-- ============ INTERACTIONS / BLOCKS / REPORTS ============
create table public.profile_interactions (
  id uuid primary key default gen_random_uuid(),
  actor_profile_id uuid not null references public.profiles(id) on delete cascade,
  target_profile_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('like','save','hide')),
  created_at timestamptz not null default now(),
  unique (actor_profile_id, target_profile_id, kind),
  check (actor_profile_id <> target_profile_id)
);
create index profile_interactions_target_idx on public.profile_interactions (target_profile_id);
grant select, insert, delete on public.profile_interactions to authenticated;
grant all on public.profile_interactions to service_role;
alter table public.profile_interactions enable row level security;
create policy "Members read own interactions" on public.profile_interactions for select to authenticated using (actor_profile_id = public.my_entity_id());
create policy "Members add own interactions" on public.profile_interactions for insert to authenticated
  with check (actor_profile_id = public.my_entity_id() and public.is_approved(auth.uid()));
create policy "Members remove own interactions" on public.profile_interactions for delete to authenticated using (actor_profile_id = public.my_entity_id());

create table public.blocks (
  id uuid primary key default gen_random_uuid(),
  blocker_profile_id uuid not null references public.profiles(id) on delete cascade,
  blocked_profile_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (blocker_profile_id, blocked_profile_id),
  check (blocker_profile_id <> blocked_profile_id)
);
create index blocks_blocked_idx on public.blocks (blocked_profile_id);
grant select, delete on public.blocks to authenticated;
grant all on public.blocks to service_role;
alter table public.blocks enable row level security;
create policy "Members read own blocks" on public.blocks for select to authenticated using (blocker_profile_id = public.my_entity_id());
create policy "Members remove own blocks" on public.blocks for delete to authenticated using (blocker_profile_id = public.my_entity_id());

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_profile_id uuid not null references public.profiles(id) on delete cascade,
  target_profile_id uuid not null references public.profiles(id) on delete cascade,
  reason text not null check (reason in ('fake_profile','harassment','inappropriate_content','spam','underage','other')),
  details text check (char_length(details) <= 2000),
  status text not null default 'open' check (status in ('open','reviewing','resolved','dismissed')),
  resolved_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index reports_target_idx on public.reports (target_profile_id);
create index reports_reporter_idx on public.reports (reporter_profile_id);
create index reports_status_idx on public.reports (status);
grant select, insert, update on public.reports to authenticated;
grant all on public.reports to service_role;
alter table public.reports enable row level security;
create policy "Members read own reports" on public.reports for select to authenticated using (reporter_profile_id = public.my_entity_id());
create policy "Members file reports" on public.reports for insert to authenticated
  with check (reporter_profile_id = public.my_entity_id() and status = 'open' and resolved_by is null);
create policy "Staff read reports" on public.reports for select to authenticated using (public.is_staff(auth.uid()));
create policy "Staff update reports" on public.reports for update to authenticated using (public.is_staff(auth.uid())) with check (public.is_staff(auth.uid()));
create trigger reports_updated before update on public.reports for each row execute function public.set_updated_at();
create trigger reports_audit after update on public.reports for each row execute function public.audit_row_change();

-- ============ CONNECTIONS ============
create table public.connection_requests (
  id uuid primary key default gen_random_uuid(),
  from_profile_id uuid not null references public.profiles(id) on delete cascade,
  to_profile_id uuid not null references public.profiles(id) on delete cascade,
  why text not null check (char_length(why) <= 600),
  in_common text check (char_length(in_common) <= 400),
  looking_for text check (char_length(looking_for) <= 400),
  status public.connection_request_status not null default 'pending',
  response_message text check (char_length(response_message) <= 600),
  sender_reply text check (char_length(sender_reply) <= 600),
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  check (from_profile_id <> to_profile_id)
);
create index connection_requests_from_idx on public.connection_requests (from_profile_id, created_at desc);
create index connection_requests_to_idx on public.connection_requests (to_profile_id, status);
create unique index connection_requests_open_pair on public.connection_requests
  (least(from_profile_id, to_profile_id), greatest(from_profile_id, to_profile_id))
  where status in ('pending','info_requested');
grant select on public.connection_requests to authenticated;
grant all on public.connection_requests to service_role;
alter table public.connection_requests enable row level security;
create policy "Members read own requests" on public.connection_requests for select to authenticated
  using (from_profile_id = public.my_entity_id() or to_profile_id = public.my_entity_id());

create table public.connections (
  id uuid primary key default gen_random_uuid(),
  profile_a uuid not null references public.profiles(id) on delete cascade,
  profile_b uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (profile_a, profile_b),
  check (profile_a < profile_b)
);
create index connections_b_idx on public.connections (profile_b);
grant select on public.connections to authenticated;
grant all on public.connections to service_role;
alter table public.connections enable row level security;
create policy "Members read own connections" on public.connections for select to authenticated
  using (profile_a = public.my_entity_id() or profile_b = public.my_entity_id());

-- ============ VERIFICATION ============
create table public.verification_requests (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('phone','photo','identity','manual_review')),
  status text not null default 'pending' check (status in ('pending','submitted','approved','rejected','not_required')),
  note text,
  reviewed_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (profile_id, kind)
);
create index verification_requests_status_idx on public.verification_requests (status);
grant select, update on public.verification_requests to authenticated;
grant all on public.verification_requests to service_role;
alter table public.verification_requests enable row level security;
create policy "Members read own verification" on public.verification_requests for select to authenticated using (profile_id = auth.uid());
create policy "Staff read verification" on public.verification_requests for select to authenticated using (public.is_staff(auth.uid()));
create policy "Staff update verification" on public.verification_requests for update to authenticated using (public.is_staff(auth.uid())) with check (public.is_staff(auth.uid()));
create trigger verification_requests_updated before update on public.verification_requests for each row execute function public.set_updated_at();
create trigger verification_requests_audit after update on public.verification_requests for each row execute function public.audit_row_change();

-- ============ SIGN-UP TRIGGER ============
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
declare _name text; _role public.app_role;
begin
  _name := left(coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', ''), 60);
  insert into public.profiles (id, user_id, display_name) values (new.id, new.id, _name) on conflict do nothing;
  insert into public.profile_private (profile_id) values (new.id) on conflict do nothing;
  insert into public.member_status (profile_id) values (new.id) on conflict do nothing;
  insert into public.discovery_preferences (profile_id) values (new.id) on conflict do nothing;
  insert into public.user_roles (user_id, role) values (new.id, 'member') on conflict do nothing;
  select role into _role from public.staff_invites where lower(email) = lower(new.email);
  if _role is not null then
    insert into public.user_roles (user_id, role) values (new.id, _role) on conflict do nothing;
    insert into public.audit_logs (actor_id, action, entity, entity_id, details)
      values (new.id, 'role_granted_from_invite', 'user_roles', new.id::text, jsonb_build_object('role', _role));
  end if;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- ============ FIELD VISIBILITY ============
create or replace function public.fv_ok(_fv jsonb, _field text, _compatible boolean, _connected boolean)
returns boolean language sql immutable set search_path = public as $$
  select case coalesce(_fv->>_field, 'members')
    when 'members' then true
    when 'compatible' then coalesce(_compatible, false) or coalesce(_connected, false)
    when 'connections' then coalesce(_connected, false)
    else false end
$$;

-- ============ MEMBER CARDS (privacy-aware read path) ============
create or replace function public.member_cards(_ids uuid[] default null)
returns table (
  id uuid, account_type public.account_type, display_name text, partner_name text, age int, partner_age int,
  gender text, city text, country text, languages text[], profession text, bio text, relationship_status text,
  personality text[], interests text[], lifestyle text[], travel_styles text[], personal_values text[], intentions text[],
  avatar_url text, photos text[], is_demo boolean, liked boolean, saved boolean, connection_state text, request_id uuid
) language sql stable security definer set search_path = public as $$
  with ctx as (
    select public.my_entity_id() as me, public.setting_bool('demo.enabled', true) as demo_on, public.is_approved(auth.uid()) as ok
  ), mine as (
    select p.intentions as my_intentions, p.country as my_country,
           coalesce(d.min_age, 18) as min_age, coalesce(d.max_age, 99) as max_age,
           coalesce(d.account_types, array['individual','couple']::public.account_type[]) as account_types,
           coalesce(d.same_country_only, false) as same_country_only
    from ctx join public.profiles p on p.id = ctx.me
    left join public.discovery_preferences d on d.profile_id = ctx.me
  ), base as (
    select p.*, ctx.me,
      extract(year from age(current_date, pp.date_of_birth))::int as real_age,
      c.display_name as couple_name, c.bio as couple_bio, c.partner_profile_id,
      exists (select 1 from public.connections k where k.profile_a = least(ctx.me, p.id) and k.profile_b = greatest(ctx.me, p.id)) as connected,
      (p.intentions && mine.my_intentions) as compatible,
      (select r.id from public.connection_requests r where r.from_profile_id = ctx.me and r.to_profile_id = p.id and r.status in ('pending','info_requested') limit 1) as out_req,
      (select r.id from public.connection_requests r where r.from_profile_id = p.id and r.to_profile_id = ctx.me and r.status in ('pending','info_requested') limit 1) as in_req
    from ctx cross join mine
    join public.profiles p on p.id <> ctx.me
    join public.member_status ms on ms.profile_id = p.id and ms.status = 'approved'
    left join public.profile_private pp on pp.profile_id = p.id
    left join public.couples c on c.primary_profile_id = p.id and c.status = 'active'
    where ctx.ok
      and (not p.is_demo or ctx.demo_on)
      and not exists (select 1 from public.couples c2 where c2.partner_profile_id = p.id and c2.status = 'active')
      and not exists (select 1 from public.blocks b where (b.blocker_profile_id = ctx.me and b.blocked_profile_id = p.id)
                                                       or (b.blocker_profile_id = p.id and b.blocked_profile_id = ctx.me))
  )
  select b.id, b.account_type,
    case when b.couple_name is not null then b.couple_name else b.display_name end,
    partner.display_name,
    case when public.fv_ok(b.field_visibility, 'age', b.compatible, b.connected) then b.real_age end,
    case when public.fv_ok(b.field_visibility, 'age', b.compatible, b.connected) then extract(year from age(current_date, ppp.date_of_birth))::int end,
    b.gender,
    case when public.fv_ok(b.field_visibility, 'location', b.compatible, b.connected) then b.city end,
    case when public.fv_ok(b.field_visibility, 'location', b.compatible, b.connected) then b.country end,
    case when public.fv_ok(b.field_visibility, 'languages', b.compatible, b.connected) then b.languages else '{}' end,
    case when public.fv_ok(b.field_visibility, 'profession', b.compatible, b.connected) then b.profession end,
    case when public.fv_ok(b.field_visibility, 'bio', b.compatible, b.connected) then coalesce(b.couple_bio, b.bio) end,
    case when public.fv_ok(b.field_visibility, 'relationship_status', b.compatible, b.connected) then b.relationship_status end,
    case when public.fv_ok(b.field_visibility, 'personality', b.compatible, b.connected) then b.personality else '{}' end,
    case when public.fv_ok(b.field_visibility, 'interests', b.compatible, b.connected) then b.interests else '{}' end,
    case when public.fv_ok(b.field_visibility, 'lifestyle', b.compatible, b.connected) then b.lifestyle else '{}' end,
    case when public.fv_ok(b.field_visibility, 'travel_styles', b.compatible, b.connected) then b.travel_styles else '{}' end,
    case when public.fv_ok(b.field_visibility, 'personal_values', b.compatible, b.connected) then b.personal_values else '{}' end,
    b.intentions,
    b.avatar_url,
    case when public.fv_ok(b.field_visibility, 'photos', b.compatible, b.connected) then b.photos else '{}' end,
    b.is_demo,
    exists (select 1 from public.profile_interactions i where i.actor_profile_id = b.me and i.target_profile_id = b.id and i.kind = 'like'),
    exists (select 1 from public.profile_interactions i where i.actor_profile_id = b.me and i.target_profile_id = b.id and i.kind = 'save'),
    case when b.connected then 'connected' when b.out_req is not null then 'pending_out' when b.in_req is not null then 'pending_in' else 'none' end,
    coalesce(b.in_req, b.out_req)
  from base b
  cross join mine
  left join public.profiles partner on partner.id = b.partner_profile_id
  left join public.profile_private ppp on ppp.profile_id = partner.id
  where (b.connected or b.out_req is not null or b.in_req is not null
         or b.visibility = 'members' or (b.visibility = 'compatible' and b.compatible))
    and (
      (_ids is not null and b.id = any(_ids))
      or (_ids is null
          and not b.connected
          and not exists (select 1 from public.profile_interactions h where h.actor_profile_id = b.me and h.target_profile_id = b.id and h.kind = 'hide')
          and b.account_type = any(mine.account_types)
          and (b.real_age is null or b.real_age between mine.min_age and mine.max_age)
          and (not mine.same_country_only or b.country = mine.my_country))
    )
$$;

-- ============ ONBOARDING ============
create or replace function public.complete_onboarding(_date_of_birth date, _accept_terms boolean, _accept_privacy boolean, _accept_guidelines boolean)
returns public.membership_status language plpgsql security definer set search_path = public as $$
declare _uid uuid := auth.uid(); _name text; _new public.membership_status; _current public.membership_status;
begin
  if _uid is null then raise exception 'NOT_AUTHENTICATED'; end if;
  if not (coalesce(_accept_terms,false) and coalesce(_accept_privacy,false) and coalesce(_accept_guidelines,false)) then
    raise exception 'CONSENT_REQUIRED';
  end if;
  if _date_of_birth is null or _date_of_birth > (current_date - interval '18 years') then raise exception 'MEMBER_MUST_BE_ADULT'; end if;
  if _date_of_birth < date '1900-01-01' then raise exception 'INVALID_DATE_OF_BIRTH'; end if;
  select display_name into _name from public.profiles where id = _uid;
  if coalesce(trim(_name), '') = '' then raise exception 'PROFILE_INCOMPLETE'; end if;

  update public.profile_private set date_of_birth = _date_of_birth,
    terms_accepted_at = coalesce(terms_accepted_at, now()),
    privacy_accepted_at = coalesce(privacy_accepted_at, now()),
    guidelines_accepted_at = coalesce(guidelines_accepted_at, now())
  where profile_id = _uid;

  select status into _current from public.member_status where profile_id = _uid;
  if _current in ('application_submitted','verification_pending') then
    _new := case when public.setting_bool('verification.manual_approval', false) then 'under_review'::public.membership_status else 'approved'::public.membership_status end;
    update public.member_status set status = _new, onboarding_completed_at = now() where profile_id = _uid;
  else
    _new := _current;
    update public.member_status set onboarding_completed_at = coalesce(onboarding_completed_at, now()) where profile_id = _uid;
  end if;

  insert into public.verification_requests (profile_id, kind) values (_uid, 'phone'), (_uid, 'photo'), (_uid, 'identity')
    on conflict do nothing;
  if public.setting_bool('verification.manual_approval', false) then
    insert into public.verification_requests (profile_id, kind, status) values (_uid, 'manual_review', 'submitted') on conflict do nothing;
  end if;

  -- Demo introductions so a new member can try accepting a request. Flagged is_demo.
  if public.setting_bool('demo.enabled', true)
     and not exists (select 1 from public.connection_requests where to_profile_id = _uid and is_demo) then
    insert into public.connection_requests (from_profile_id, to_profile_id, why, in_common, looking_for, is_demo)
    select d.id, _uid, d.why, d.in_common, d.looking_for, true
    from (values
      ('d0000000-0000-4000-8000-000000000003'::uuid, 'Welcome to the club. I host small wine evenings and always enjoy meeting someone new before the table fills up.', 'A love of long dinners and good conversation.', 'New friends for shared evenings.'),
      ('d0000000-0000-4000-8000-000000000019'::uuid, 'We are a couple who love meeting open, curious people. Your profile felt like someone we would enjoy a weekend escape with.', 'Travel and an appetite for the unplanned.', 'Friendship with like-minded people.')
    ) as d(id, why, in_common, looking_for)
    where exists (select 1 from public.profiles p where p.id = d.id and p.is_demo);
  end if;

  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
    values (_uid, 'onboarding_completed', 'member_status', _uid::text, jsonb_build_object('status', _new));
  return _new;
end $$;

-- ============ COUPLES ACTIONS ============
create or replace function public.create_couple(_display_name text)
returns public.couples language plpgsql security definer set search_path = public as $$
declare _uid uuid := auth.uid(); _row public.couples;
begin
  if _uid is null then raise exception 'NOT_AUTHENTICATED'; end if;
  if char_length(coalesce(trim(_display_name),'')) < 1 then raise exception 'NAME_REQUIRED'; end if;
  if exists (select 1 from public.couples where primary_profile_id = _uid or partner_profile_id = _uid) then raise exception 'ALREADY_IN_COUPLE'; end if;
  update public.profiles set account_type = 'couple' where id = _uid;
  insert into public.couples (primary_profile_id, display_name, invite_code)
    values (_uid, left(trim(_display_name), 80), upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10)))
    returning * into _row;
  return _row;
end $$;

create or replace function public.join_couple(_invite_code text)
returns public.couples language plpgsql security definer set search_path = public as $$
declare _uid uuid := auth.uid(); _row public.couples;
begin
  if _uid is null then raise exception 'NOT_AUTHENTICATED'; end if;
  if exists (select 1 from public.couples where primary_profile_id = _uid or partner_profile_id = _uid) then raise exception 'ALREADY_IN_COUPLE'; end if;
  select * into _row from public.couples where invite_code = upper(trim(_invite_code)) and status = 'pending' and partner_profile_id is null for update;
  if _row.id is null then raise exception 'INVITE_NOT_FOUND'; end if;
  update public.couples set partner_profile_id = _uid, status = 'active' where id = _row.id returning * into _row;
  update public.profiles set account_type = 'couple' where id = _uid;
  insert into public.audit_logs (actor_id, action, entity, entity_id) values (_uid, 'couple_joined', 'couples', _row.id::text);
  return _row;
end $$;

-- ============ CONNECTION ACTIONS ============
create or replace function public.send_connection_request(_to uuid, _why text, _in_common text, _looking_for text)
returns uuid language plpgsql security definer set search_path = public as $$
declare _me uuid := public.my_entity_id(); _id uuid; _min int; _limit int; _cool int;
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED'; end if;
  if not public.is_approved(auth.uid()) then raise exception 'NOT_APPROVED'; end if;
  if _to = _me then raise exception 'INVALID_TARGET'; end if;
  _min := public.setting_int('connections.intro_min_length', 20);
  _limit := public.setting_int('connections.daily_request_limit', 5);
  _cool := public.setting_int('connections.decline_cooldown_days', 30);
  if char_length(coalesce(trim(_why),'')) < _min then raise exception 'INTRO_TOO_SHORT'; end if;
  if not exists (select 1 from public.member_cards(array[_to])) then raise exception 'MEMBER_UNAVAILABLE'; end if;
  if exists (select 1 from public.connections where profile_a = least(_me,_to) and profile_b = greatest(_me,_to)) then raise exception 'ALREADY_CONNECTED'; end if;
  if exists (select 1 from public.connection_requests where status in ('pending','info_requested')
             and least(from_profile_id,to_profile_id) = least(_me,_to) and greatest(from_profile_id,to_profile_id) = greatest(_me,_to)) then
    raise exception 'REQUEST_ALREADY_OPEN';
  end if;
  if exists (select 1 from public.connection_requests where from_profile_id = _me and to_profile_id = _to
             and status in ('declined','ignored') and coalesce(responded_at, created_at) > now() - make_interval(days => _cool)) then
    raise exception 'COOLDOWN_ACTIVE';
  end if;
  if (select count(*) from public.connection_requests where from_profile_id = _me and created_at > now() - interval '24 hours') >= _limit then
    raise exception 'DAILY_LIMIT_REACHED';
  end if;
  insert into public.connection_requests (from_profile_id, to_profile_id, why, in_common, looking_for)
    values (_me, _to, trim(_why), nullif(trim(coalesce(_in_common,'')),''), nullif(trim(coalesce(_looking_for,'')),''))
    returning id into _id;
  return _id;
end $$;

create or replace function public.respond_connection_request(_request_id uuid, _action text, _message text default null)
returns public.connection_request_status language plpgsql security definer set search_path = public as $$
declare _me uuid := public.my_entity_id(); _r public.connection_requests; _new public.connection_request_status;
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED'; end if;
  select * into _r from public.connection_requests where id = _request_id for update;
  if _r.id is null or (_r.from_profile_id <> _me and _r.to_profile_id <> _me) then raise exception 'REQUEST_NOT_FOUND'; end if;
  if _r.status not in ('pending','info_requested') then raise exception 'REQUEST_CLOSED'; end if;

  if _action = 'withdraw' then
    if _r.from_profile_id <> _me then raise exception 'NOT_ALLOWED'; end if;
    _new := 'withdrawn';
  elsif _action = 'reply' then
    if _r.from_profile_id <> _me or _r.status <> 'info_requested' then raise exception 'NOT_ALLOWED'; end if;
    if char_length(coalesce(trim(_message),'')) < 1 then raise exception 'MESSAGE_REQUIRED'; end if;
    update public.connection_requests set sender_reply = left(trim(_message), 600), status = 'pending' where id = _r.id;
    return 'pending';
  else
    if _r.to_profile_id <> _me then raise exception 'NOT_ALLOWED'; end if;
    if _action = 'accept' then
      if not public.is_approved(auth.uid()) then raise exception 'NOT_APPROVED'; end if;
      _new := 'accepted';
      insert into public.connections (profile_a, profile_b) values (least(_r.from_profile_id,_r.to_profile_id), greatest(_r.from_profile_id,_r.to_profile_id)) on conflict do nothing;
    elsif _action = 'decline' then _new := 'declined';
    elsif _action = 'ignore' then _new := 'ignored';
    elsif _action = 'request_info' then
      if char_length(coalesce(trim(_message),'')) < 1 then raise exception 'MESSAGE_REQUIRED'; end if;
      _new := 'info_requested';
    else raise exception 'UNKNOWN_ACTION';
    end if;
  end if;

  update public.connection_requests
    set status = _new, responded_at = now(),
        response_message = case when _action = 'request_info' then left(trim(_message), 600) else response_message end
    where id = _r.id;
  return _new;
end $$;

create or replace function public.remove_connection(_other uuid)
returns void language plpgsql security definer set search_path = public as $$
declare _me uuid := public.my_entity_id();
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED'; end if;
  delete from public.connections where profile_a = least(_me,_other) and profile_b = greatest(_me,_other);
end $$;

create or replace function public.block_member(_target uuid)
returns void language plpgsql security definer set search_path = public as $$
declare _me uuid := public.my_entity_id();
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED'; end if;
  if _target = _me then raise exception 'INVALID_TARGET'; end if;
  insert into public.blocks (blocker_profile_id, blocked_profile_id) values (_me, _target) on conflict do nothing;
  delete from public.connections where profile_a = least(_me,_target) and profile_b = greatest(_me,_target);
  update public.connection_requests set status = case when from_profile_id = _me then 'withdrawn' else 'declined' end::public.connection_request_status, responded_at = now()
    where status in ('pending','info_requested')
      and least(from_profile_id,to_profile_id) = least(_me,_target) and greatest(from_profile_id,to_profile_id) = greatest(_me,_target);
  delete from public.profile_interactions where actor_profile_id = _me and target_profile_id = _target and kind in ('like','save');
end $$;

-- ============ ADMIN ACTIONS ============
create or replace function public.admin_list_members()
returns table (id uuid, display_name text, email text, account_type public.account_type, status public.membership_status,
  city text, country text, age int, is_demo boolean, onboarding_completed_at timestamptz, created_at timestamptz, roles text[])
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_staff(auth.uid()) then raise exception 'FORBIDDEN'; end if;
  return query
  select p.id, p.display_name, u.email::text, p.account_type, ms.status, p.city, p.country,
    extract(year from age(current_date, pp.date_of_birth))::int, p.is_demo, ms.onboarding_completed_at, p.created_at,
    coalesce((select array_agg(r.role::text order by r.role) from public.user_roles r where r.user_id = p.user_id), '{}')
  from public.profiles p
  join public.member_status ms on ms.profile_id = p.id
  left join public.profile_private pp on pp.profile_id = p.id
  left join auth.users u on u.id = p.user_id
  order by p.created_at desc;
end $$;

create or replace function public.admin_set_member_status(_profile_id uuid, _status public.membership_status, _note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare _old public.membership_status;
begin
  if not public.is_staff(auth.uid()) then raise exception 'FORBIDDEN'; end if;
  select status into _old from public.member_status where profile_id = _profile_id for update;
  if _old is null then raise exception 'MEMBER_NOT_FOUND'; end if;
  update public.member_status set status = _status, reviewed_by = auth.uid(), review_note = _note where profile_id = _profile_id;
  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
    values (auth.uid(), 'member_status_changed', 'member_status', _profile_id::text, jsonb_build_object('from', _old, 'to', _status, 'note', _note));
end $$;

create or replace function public.admin_set_role(_user_id uuid, _role public.app_role, _grant boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.has_role(auth.uid(), 'super_admin') then raise exception 'FORBIDDEN'; end if;
  if _role = 'super_admin' and not _grant and _user_id = auth.uid() then raise exception 'CANNOT_REMOVE_OWN_SUPER_ADMIN'; end if;
  if _grant then
    insert into public.user_roles (user_id, role) values (_user_id, _role) on conflict do nothing;
  else
    delete from public.user_roles where user_id = _user_id and role = _role;
  end if;
  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
    values (auth.uid(), case when _grant then 'role_granted' else 'role_revoked' end, 'user_roles', _user_id::text, jsonb_build_object('role', _role));
end $$;

-- ============ FUNCTION PRIVILEGES ============
do $$
begin
  if exists (select 1 from pg_policies where roles && array['public','anon']::name[]
             and concat(qual, ' ', with_check) ~ '(has_role|is_staff|is_approved|my_entity_id)\(') then
    raise exception 'a policy that calls a role helper still applies to anon';
  end if;
end $$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
revoke execute on function public.is_staff(uuid) from public, anon;
revoke execute on function public.is_approved(uuid) from public, anon;
revoke execute on function public.my_entity_id() from public, anon;
revoke execute on function public.setting_bool(text, boolean) from public, anon;
revoke execute on function public.setting_int(text, int) from public, anon;
revoke execute on function public.member_cards(uuid[]) from public, anon;
revoke execute on function public.complete_onboarding(date, boolean, boolean, boolean) from public, anon;
revoke execute on function public.create_couple(text) from public, anon;
revoke execute on function public.join_couple(text) from public, anon;
revoke execute on function public.send_connection_request(uuid, text, text, text) from public, anon;
revoke execute on function public.respond_connection_request(uuid, text, text) from public, anon;
revoke execute on function public.remove_connection(uuid) from public, anon;
revoke execute on function public.block_member(uuid) from public, anon;
revoke execute on function public.admin_list_members() from public, anon;
revoke execute on function public.admin_set_member_status(uuid, public.membership_status, text) from public, anon;
revoke execute on function public.admin_set_role(uuid, public.app_role, boolean) from public, anon;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.audit_row_change() from public, anon, authenticated;
grant execute on function public.has_role(uuid, public.app_role), public.is_staff(uuid), public.is_approved(uuid), public.my_entity_id(),
  public.setting_bool(text, boolean), public.setting_int(text, int), public.member_cards(uuid[]),
  public.complete_onboarding(date, boolean, boolean, boolean), public.create_couple(text), public.join_couple(text),
  public.send_connection_request(uuid, text, text, text), public.respond_connection_request(uuid, text, text),
  public.remove_connection(uuid), public.block_member(uuid), public.admin_list_members(),
  public.admin_set_member_status(uuid, public.membership_status, text), public.admin_set_role(uuid, public.app_role, boolean)
  to authenticated, service_role;

-- ============ DEMO MEMBERS (fictional, is_demo = true) ============
insert into public.profiles (id, account_type, display_name, gender, city, country, languages, profession, bio, relationship_status,
  personality, interests, lifestyle, travel_styles, personal_values, intentions, is_demo) values
('d0000000-0000-4000-8000-000000000001','individual','Clara','woman','Munich','DE','{de,en,fr}','Gallery Director','I spend my days among paintings and my evenings looking for conversations that are just as layered.','single','{thoughtful,creative}','{art,architecture,wine,literature,travel}','{social,early_riser}','{city_breaks,planned}','{curiosity,honesty,discretion}','{friendship,conversations,events}',true),
('d0000000-0000-4000-8000-000000000002','individual','Matteo','man','Milan','IT','{it,en}','Architect','Believer in slow lunches, sharp lines and saying yes to the detour.','single','{adventurous,creative}','{architecture,design,fine_dining,sailing,photography}','{active,social}','{spontaneous,road_trips,beach}','{openness,humour,ambition}','{dating,travel_companions,shared_activities}',true),
('d0000000-0000-4000-8000-000000000003','individual','Ioana','woman','Bucharest','RO','{ro,en,fr}','Sommelier','I host small tables where strangers leave as friends. Ask me about Romanian reds.','single','{extrovert,playful}','{wine,fine_dining,cooking,jazz,travel}','{social,night_owl}','{spontaneous,city_breaks}','{kindness,humour,openness}','{friendship,events,conversations}',true),
('d0000000-0000-4000-8000-000000000004','individual','Jonas','man','Berlin','DE','{de,en}','Product Designer','Quietly curious. Happiest on a long run or in a tiny cinema with subtitles.','single','{introvert,analytical}','{design,cinema,running,coffee,technology}','{early_riser,health_conscious}','{planned,mountains}','{honesty,independence,curiosity}','{conversations,friendship,dating}',true),
('d0000000-0000-4000-8000-000000000005','individual','Amara','woman','London','GB','{en,fr}','Venture Partner','Building companies by day, collecting stories by night. I travel light and listen well.','single','{extrovert,analytical}','{entrepreneurship,art,theatre,tennis,travel}','{active,social}','{luxury,city_breaks,spontaneous}','{ambition,loyalty,openness}','{networking,friendship,travel_companions}',true),
('d0000000-0000-4000-8000-000000000006','individual','Lukas','man','Vienna','AT','{de,en}','Cellist','Music taught me patience. I am looking for people who enjoy silence as much as conversation.','divorced','{calm,thoughtful}','{music,jazz,literature,hiking,wine}','{homebody,non_smoker}','{mountains,planned}','{discretion,kindness,loyalty}','{conversations,friendship,events}',true),
('d0000000-0000-4000-8000-000000000007','individual','Sofia','woman','Lisbon','PT','{pt,en,es}','Travel Editor','I write about places for a living and still get lost on purpose.','single','{adventurous,playful}','{travel,photography,cooking,dancing,literature}','{social,active}','{spontaneous,beach,adventure}','{curiosity,openness,humour}','{travel_companions,friendship,dating}',true),
('d0000000-0000-4000-8000-000000000008','individual','Andrei','man','Cluj-Napoca','RO','{ro,en,de}','Tech Founder','Founder between chapters. Trading screen time for mountain time and better dinners.','single','{ambivert,analytical}','{technology,entrepreneurship,skiing,hiking,coffee}','{active,early_riser}','{mountains,adventure,road_trips}','{ambition,honesty,independence}','{networking,shared_activities,friendship}',true),
('d0000000-0000-4000-8000-000000000009','individual','Helena','woman','Zurich','CH','{de,en,it}','Cardiologist','Precise at work, unhurried everywhere else. Sailing, opera and long Sunday tables.','divorced','{calm,thoughtful}','{sailing,theatre,wine,wellness,travel}','{health_conscious,early_riser}','{luxury,wellness_retreats,planned}','{discretion,loyalty,family}','{friendship,conversations,travel_companions}',true),
('d0000000-0000-4000-8000-000000000010','individual','Daniel','man','Hamburg','DE','{de,en}','Documentary Filmmaker','I ask too many questions and remember the answers. Coffee first, then anything.','single','{extrovert,creative}','{cinema,photography,music,coffee,travel}','{night_owl,social}','{spontaneous,road_trips,adventure}','{curiosity,honesty,humour}','{conversations,dating,shared_activities}',true),
('d0000000-0000-4000-8000-000000000011','individual','Priya','woman','Amsterdam','NL','{en,nl}','Data Scientist','Numbers by day, yoga and natural wine by night. Looking for my people in a new city.','single','{ambivert,analytical}','{yoga,wellness,wine,technology,art}','{health_conscious,active}','{wellness_retreats,city_breaks}','{kindness,independence,curiosity}','{friendship,shared_activities,events}',true),
('d0000000-0000-4000-8000-000000000012','individual','Étienne','man','Paris','FR','{fr,en}','Chef','I cook to bring people together. The best nights have no menu and no plan.','open','{playful,creative}','{cooking,fine_dining,wine,jazz,travel}','{night_owl,social}','{spontaneous,city_breaks,beach}','{openness,humour,kindness}','{events,friendship,dating}',true),
('d0000000-0000-4000-8000-000000000013','individual','Mira','woman','Vienna','AT','{de,en}','Interior Designer','I notice the light in every room. Warm, direct and a little bit nosy.','single','{creative,extrovert}','{design,architecture,fashion,cocktails,art}','{social,pet_lover}','{city_breaks,luxury}','{honesty,humour,loyalty}','{dating,friendship,events}',true),
('d0000000-0000-4000-8000-000000000014','individual','Tobias','man','Munich','DE','{de,en}','Sailing Instructor','Half the year on the water, half in the city. Easygoing and always planning the next crossing.','divorced','{adventurous,calm}','{sailing,skiing,hiking,cooking,travel}','{active,early_riser}','{adventure,beach,mountains}','{independence,loyalty,openness}','{travel_companions,shared_activities,friendship}',true),
('d0000000-0000-4000-8000-000000000015','individual','Elena','woman','Timișoara','RO','{ro,en,it}','Lawyer','Structured during the week, spontaneous on weekends. Theatre, tennis and terrible puns.','single','{ambivert,thoughtful}','{theatre,tennis,literature,fine_dining,travel}','{active,non_smoker}','{planned,city_breaks,luxury}','{honesty,ambition,family}','{dating,networking,conversations}',true),
('d0000000-0000-4000-8000-000000000016','individual','Kenji','man','Berlin','DE','{en,de}','Photographer','I look for quiet moments in loud cities. Film cameras, vinyl and late ramen.','single','{introvert,creative}','{photography,music,cinema,coffee,design}','{night_owl,homebody}','{city_breaks,spontaneous}','{curiosity,discretion,kindness}','{conversations,friendship,shared_activities}',true),
('d0000000-0000-4000-8000-000000000017','individual','Anneke','woman','Amsterdam','NL','{nl,en,de}','Wellness Founder','I built a retreat business around one idea: people open up when they slow down.','in_relationship','{calm,extrovert}','{wellness,yoga,hiking,cooking,entrepreneurship}','{health_conscious,early_riser}','{wellness_retreats,mountains,adventure}','{kindness,openness,independence}','{friendship,networking,events}',true),
('d0000000-0000-4000-8000-000000000018','individual','Rafael','man','Barcelona','ES','{es,en,pt}','Jazz Pianist','Improvisation is my profession and my philosophy. Late sets, early swims.','single','{playful,adventurous}','{jazz,music,dancing,cocktails,travel}','{night_owl,social}','{spontaneous,beach,city_breaks}','{humour,openness,curiosity}','{dating,events,conversations}',true),
('d0000000-0000-4000-8000-000000000019','couple','Nora','woman','Munich','DE','{de,en}','Brand Strategist','','married','{extrovert,playful}','{fine_dining,wine,travel,art,dancing}','{social,active}','{spontaneous,city_breaks,luxury}','{openness,humour,loyalty}','{couple_friendships,events,travel_companions}',true),
('d0000000-0000-4000-8000-000000000020','couple','Felix','man','Munich','DE','{de,en}','Surgeon','','married','{calm,thoughtful}','{skiing,wine,cooking,travel}','{active}','{mountains,luxury}','{loyalty,honesty}','{couple_friendships,events}',true),
('d0000000-0000-4000-8000-000000000021','couple','Camille','woman','Lyon','FR','{fr,en,it}','Curator','','in_relationship','{creative,thoughtful}','{art,cooking,cinema,travel,wine}','{homebody,social}','{road_trips,city_breaks,planned}','{curiosity,kindness,discretion}','{couple_friendships,conversations,shared_activities}',true),
('d0000000-0000-4000-8000-000000000022','couple','Julien','man','Lyon','FR','{fr,en}','Winemaker','','in_relationship','{calm,playful}','{wine,cooking,hiking}','{early_riser}','{road_trips,mountains}','{kindness,humour}','{couple_friendships,shared_activities}',true),
('d0000000-0000-4000-8000-000000000023','couple','Marcus','man','Berlin','DE','{en,de}','Creative Director','','married','{extrovert,creative}','{design,fashion,cocktails,travel,music}','{social,night_owl}','{city_breaks,beach,luxury}','{openness,humour,honesty}','{couple_friendships,events,travel_companions,networking}',true),
('d0000000-0000-4000-8000-000000000024','couple','David','man','Berlin','DE','{de,en,es}','Pediatrician','','married','{calm,thoughtful}','{literature,running,cooking,travel}','{health_conscious}','{beach,planned}','{kindness,family}','{couple_friendships,events}',true);

insert into public.profile_private (profile_id, date_of_birth)
select ('d0000000-0000-4000-8000-0000000000' || lpad(n::text, 2, '0'))::uuid, make_date(y, 1 + (n % 12), 1 + (n % 27))
from (values (1,1988),(2,1984),(3,1991),(4,1989),(5,1986),(6,1980),(7,1992),(8,1987),(9,1978),(10,1983),(11,1990),(12,1982),
  (13,1985),(14,1976),(15,1989),(16,1988),(17,1981),(18,1979),(19,1986),(20,1984),(21,1983),(22,1981),(23,1979),(24,1982)) as t(n, y);

insert into public.member_status (profile_id, status, onboarding_completed_at)
select id, 'approved', now() from public.profiles where is_demo;

insert into public.couples (primary_profile_id, partner_profile_id, display_name, bio, invite_code, status, is_demo) values
('d0000000-0000-4000-8000-000000000019','d0000000-0000-4000-8000-000000000020','Nora & Felix','Ten years together and still curious. We love hosting, long weekends away and meeting couples who laugh easily.','DEMO000019','active',true),
('d0000000-0000-4000-8000-000000000021','d0000000-0000-4000-8000-000000000022','Camille & Julien','A curator and a winemaker between Lyon and the vineyards. Come for the cellar, stay for the conversation.','DEMO000021','active',true),
('d0000000-0000-4000-8000-000000000023','d0000000-0000-4000-8000-000000000024','Marcus & David','City people with a soft spot for the sea. Looking for other couples for dinners, gallery nights and escapes.','DEMO000023','active',true);
