create table public.membership_plans (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z][a-z0-9_]{1,40}$'),
  name text not null check (char_length(name) between 2 and 40),
  audience public.account_type not null,
  tier_rank int not null check (tier_rank between 0 and 20),
  tagline jsonb not null default '{}'::jsonb,
  benefits jsonb not null default '{}'::jsonb,
  price_monthly_cents int not null default 0 check (price_monthly_cents >= 0),
  price_yearly_cents int not null default 0 check (price_yearly_cents >= 0),
  monthly_points int not null default 0 check (monthly_points >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (audience, tier_rank)
);
grant select on public.membership_plans to authenticated;
grant all on public.membership_plans to service_role;
alter table public.membership_plans enable row level security;
create policy "Members read active plans" on public.membership_plans for select to authenticated using (is_active or public.is_staff(auth.uid()));
create trigger membership_plans_updated before update on public.membership_plans for each row execute function public.set_updated_at();
create trigger membership_plans_audit after insert or update on public.membership_plans for each row execute function public.audit_row_change();

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  plan_id uuid not null references public.membership_plans(id),
  billing_interval text not null check (billing_interval in ('month','year','complimentary')),
  status text not null default 'active' check (status in ('active','past_due','ended')),
  source text not null default 'staff' check (source in ('staff','payment')),
  started_at timestamptz not null default now(),
  current_period_end timestamptz,
  ended_at timestamptz,
  cancel_at_period_end boolean not null default false,
  granted_by uuid,
  note text check (note is null or char_length(note) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index subscriptions_one_current on public.subscriptions (profile_id) where status <> 'ended';
create index subscriptions_plan_idx on public.subscriptions (plan_id);
grant select on public.subscriptions to authenticated;
grant all on public.subscriptions to service_role;
alter table public.subscriptions enable row level security;
create policy "Members read own subscription" on public.subscriptions for select to authenticated using (profile_id = public.my_entity_id());
create policy "Staff read subscriptions" on public.subscriptions for select to authenticated using (public.is_staff(auth.uid()));
create trigger subscriptions_updated before update on public.subscriptions for each row execute function public.set_updated_at();
create trigger subscriptions_audit after insert or update on public.subscriptions for each row execute function public.audit_row_change();

-- The plan the signed-in member (or their couple) holds right now; the free base plan when there is no running subscription.
create or replace function public.my_membership()
returns table (plan_id uuid, slug text, name text, audience public.account_type, tier_rank int, billing_interval text, source text, current_period_end timestamptz, cancel_at_period_end boolean)
language sql stable security definer set search_path = public as $$
  with me as (select p.id, p.account_type from public.profiles p where p.id = public.my_entity_id()),
  sub as (
    select s.* from public.subscriptions s join me on s.profile_id = me.id
    where s.status <> 'ended' and (s.current_period_end is null or s.current_period_end > now())
    limit 1
  )
  select pl.id, pl.slug, pl.name, pl.audience, pl.tier_rank, sub.billing_interval, sub.source, sub.current_period_end, coalesce(sub.cancel_at_period_end, false)
  from me
  join public.membership_plans pl on pl.id = coalesce(
    (select s.plan_id from sub s),
    (select b.id from public.membership_plans b where b.audience = me.account_type and b.tier_rank = 0))
  left join sub on true
$$;

create or replace function public.admin_memberships()
returns table (profile_id uuid, plan_id uuid, plan_name text, billing_interval text, source text, current_period_end timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_staff(auth.uid()) then raise exception 'FORBIDDEN'; end if;
  return query
    select s.profile_id, s.plan_id, pl.name, s.billing_interval, s.source, s.current_period_end
    from public.subscriptions s join public.membership_plans pl on pl.id = s.plan_id
    where s.status <> 'ended' and (s.current_period_end is null or s.current_period_end > now());
end $$;

create or replace function public.admin_save_plan(_id uuid, _data jsonb)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  _plan_id uuid := _id; _old public.membership_plans;
  _name text := trim(coalesce(_data ->> 'name', ''));
  _monthly int := coalesce((_data ->> 'price_monthly_cents')::int, 0);
  _yearly int := coalesce((_data ->> 'price_yearly_cents')::int, 0);
  _points int := coalesce((_data ->> 'monthly_points')::int, 0);
  _active boolean := coalesce((_data ->> 'is_active')::boolean, true);
  _tagline jsonb := coalesce(_data -> 'tagline', '{}'::jsonb);
  _benefits jsonb := coalesce(_data -> 'benefits', '{}'::jsonb);
begin
  if not public.is_staff(auth.uid()) then raise exception 'FORBIDDEN'; end if;
  if char_length(_name) not between 2 and 40 or _monthly < 0 or _yearly < 0 or _points < 0
     or jsonb_typeof(_tagline) <> 'object' or jsonb_typeof(_benefits) <> 'object' then
    raise exception 'PLAN_INVALID';
  end if;
  if _plan_id is null then
    if coalesce(_data ->> 'slug', '') !~ '^[a-z][a-z0-9_]{1,40}$' or coalesce(_data ->> 'audience', '') not in ('individual','couple')
       or coalesce((_data ->> 'tier_rank')::int, 0) not between 1 and 20 then
      raise exception 'PLAN_INVALID';
    end if;
    begin
      insert into public.membership_plans (slug, name, audience, tier_rank, tagline, benefits, price_monthly_cents, price_yearly_cents, monthly_points, is_active)
        values (_data ->> 'slug', _name, (_data ->> 'audience')::public.account_type, (_data ->> 'tier_rank')::int, _tagline, _benefits, _monthly, _yearly, _points, _active)
        returning id into _plan_id;
    exception when unique_violation then raise exception 'PLAN_DUPLICATE';
    end;
  else
    select * into _old from public.membership_plans where id = _plan_id for update;
    if _old.id is null then raise exception 'PLAN_INVALID'; end if;
    -- The base plan is what every member falls back to: it stays free and available.
    if _old.tier_rank = 0 and (_monthly > 0 or _yearly > 0 or not _active) then raise exception 'PLAN_BASE_LOCKED'; end if;
    update public.membership_plans set name = _name, tagline = _tagline, benefits = _benefits, price_monthly_cents = _monthly,
      price_yearly_cents = _yearly, monthly_points = _points, is_active = _active
    where id = _plan_id;
  end if;
  return _plan_id;
end $$;

-- Staff give a member (or couple) a plan without payment, or return them to the free base plan.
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
end $$;

revoke execute on function public.my_membership() from public, anon;
revoke execute on function public.admin_memberships() from public, anon;
revoke execute on function public.admin_save_plan(uuid, jsonb) from public, anon;
revoke execute on function public.admin_set_membership(uuid, uuid, timestamptz, text) from public, anon;
grant execute on function public.my_membership() to authenticated, service_role;
grant execute on function public.admin_memberships() to authenticated, service_role;
grant execute on function public.admin_save_plan(uuid, jsonb) to authenticated, service_role;
grant execute on function public.admin_set_membership(uuid, uuid, timestamptz, text) to authenticated, service_role;

insert into public.membership_plans (slug, name, audience, tier_rank, price_monthly_cents, price_yearly_cents, monthly_points, tagline, benefits) values
('essential', 'Essential', 'individual', 0, 0, 0, 0,
 '{"en":"Your place in the club.","de":"Ihr Platz im Club.","ro":"Locul tău în club."}',
 '{"en":["Verified member profile","Limited member discovery","Basic social features","Limited connection requests","Access to selected paid experiences","Basic community participation"],
   "de":["Verifiziertes Mitgliederprofil","Eingeschränktes Entdecken von Mitgliedern","Grundlegende soziale Funktionen","Begrenzte Kontaktanfragen","Zugang zu ausgewählten kostenpflichtigen Erlebnissen","Teilnahme an der Community"],
   "ro":["Profil de membru verificat","Descoperire limitată a membrilor","Funcții sociale de bază","Cereri de conectare limitate","Acces la experiențe cu plată selectate","Participare de bază în comunitate"]}'),
('plus', 'Plus', 'individual', 1, 1990, 19900, 100,
 '{"en":"See more, connect more.","de":"Mehr sehen, mehr verbinden.","ro":"Vezi mai mult, conectează-te mai mult."}',
 '{"en":["Extended discovery","Additional connection requests","Advanced filters","Monthly reward points","Selected event discounts","Enhanced profile customization","Access to exclusive community spaces"],
   "de":["Erweitertes Entdecken","Zusätzliche Kontaktanfragen","Erweiterte Filter","Monatliche Prämienpunkte","Ausgewählte Event-Rabatte","Erweiterte Profilgestaltung","Zugang zu exklusiven Community-Bereichen"],
   "ro":["Descoperire extinsă","Cereri de conectare suplimentare","Filtre avansate","Puncte de recompensă lunare","Reduceri la evenimente selectate","Personalizare extinsă a profilului","Acces la spații exclusive ale comunității"]}'),
('premium', 'Premium', 'individual', 2, 4990, 49900, 300,
 '{"en":"The full club experience.","de":"Das ganze Cluberlebnis.","ro":"Experiența completă a clubului."}',
 '{"en":["Expanded discovery and social functionality","Advanced compatibility insights","Priority event booking","Higher monthly reward points","Exclusive experiences","Selected professional photography benefits","Private memories access","Premium event discounts"],
   "de":["Erweitertes Entdecken und soziale Funktionen","Vertiefte Einblicke in die Kompatibilität","Vorrang bei Event-Buchungen","Mehr monatliche Prämienpunkte","Exklusive Erlebnisse","Ausgewählte Vorteile bei professioneller Fotografie","Zugang zu privaten Erinnerungen","Premium-Rabatte auf Events"],
   "ro":["Descoperire și funcții sociale extinse","Detalii avansate de compatibilitate","Prioritate la rezervarea evenimentelor","Mai multe puncte de recompensă lunare","Experiențe exclusive","Beneficii selectate de fotografie profesională","Acces la amintiri private","Reduceri premium la evenimente"]}'),
('black', 'Black', 'individual', 3, 9990, 99900, 750,
 '{"en":"The inner circle.","de":"Der innere Kreis.","ro":"Cercul interior."}',
 '{"en":["Exclusive members'' circle","Early access to signature experiences","VIP event benefits","Selected professional photo and video packages","Concierge request functionality","Higher monthly reward points","Exclusive travel offers","Invitation-only experiences"],
   "de":["Exklusiver Mitgliederkreis","Früher Zugang zu Signature-Erlebnissen","VIP-Vorteile bei Events","Ausgewählte professionelle Foto- und Videopakete","Concierge-Anfragen","Mehr monatliche Prämienpunkte","Exklusive Reiseangebote","Erlebnisse nur auf Einladung"],
   "ro":["Cerc exclusiv de membri","Acces timpuriu la experiențele signature","Beneficii VIP la evenimente","Pachete foto și video profesionale selectate","Solicitări către concierge","Mai multe puncte de recompensă lunare","Oferte de călătorie exclusive","Experiențe doar pe bază de invitație"]}'),
('couple_essential', 'Couple Essential', 'couple', 0, 0, 0, 0,
 '{"en":"Your shared place in the club.","de":"Ihr gemeinsamer Platz im Club.","ro":"Locul vostru comun în club."}',
 '{"en":["Verified couple profile","Limited member discovery","Basic social features for both partners","Limited connection requests","Access to selected paid experiences"],
   "de":["Verifiziertes Paarprofil","Eingeschränktes Entdecken von Mitgliedern","Grundlegende soziale Funktionen für beide Partner","Begrenzte Kontaktanfragen","Zugang zu ausgewählten kostenpflichtigen Erlebnissen"],
   "ro":["Profil de cuplu verificat","Descoperire limitată a membrilor","Funcții sociale de bază pentru ambii parteneri","Cereri de conectare limitate","Acces la experiențe cu plată selectate"]}'),
('couple_plus', 'Couple Plus', 'couple', 1, 2990, 29900, 150,
 '{"en":"More to discover, together.","de":"Gemeinsam mehr entdecken.","ro":"Mai multe de descoperit, împreună."}',
 '{"en":["Benefits for both partners","Extended discovery","Additional connection requests","Advanced filters","Monthly reward points","Selected discounts on couples experiences"],
   "de":["Vorteile für beide Partner","Erweitertes Entdecken","Zusätzliche Kontaktanfragen","Erweiterte Filter","Monatliche Prämienpunkte","Ausgewählte Rabatte auf Erlebnisse für Paare"],
   "ro":["Beneficii pentru ambii parteneri","Descoperire extinsă","Cereri de conectare suplimentare","Filtre avansate","Puncte de recompensă lunare","Reduceri selectate la experiențe pentru cupluri"]}'),
('couple_premium', 'Couple Premium', 'couple', 2, 7990, 79900, 450,
 '{"en":"Shared experiences, first in line.","de":"Gemeinsame Erlebnisse, mit Vorrang.","ro":"Experiențe împreună, cu prioritate."}',
 '{"en":["Benefits for both partners","Priority booking for shared experiences","Advanced compatibility insights","Higher monthly reward points","Selected couple photography benefits","Private couple memories","Premium event discounts"],
   "de":["Vorteile für beide Partner","Vorrang bei der Buchung gemeinsamer Erlebnisse","Vertiefte Einblicke in die Kompatibilität","Mehr monatliche Prämienpunkte","Ausgewählte Vorteile bei Paarfotografie","Private Paar-Erinnerungen","Premium-Rabatte auf Events"],
   "ro":["Beneficii pentru ambii parteneri","Prioritate la rezervarea experiențelor comune","Detalii avansate de compatibilitate","Mai multe puncte de recompensă lunare","Beneficii selectate de fotografie de cuplu","Amintiri private de cuplu","Reduceri premium la evenimente"]}'),
('couple_black', 'Couple Black', 'couple', 3, 15990, 159900, 1100,
 '{"en":"The inner circle, for two.","de":"Der innere Kreis, zu zweit.","ro":"Cercul interior, în doi."}',
 '{"en":["Benefits for both partners","Early access to signature experiences","VIP event benefits for two","Personalised couple photo and video memories","Concierge request functionality","Exclusive travel offers for couples","Invitation-only experiences"],
   "de":["Vorteile für beide Partner","Früher Zugang zu Signature-Erlebnissen","VIP-Vorteile bei Events für zwei","Persönliche Foto- und Videoerinnerungen für Paare","Concierge-Anfragen","Exklusive Reiseangebote für Paare","Erlebnisse nur auf Einladung"],
   "ro":["Beneficii pentru ambii parteneri","Acces timpuriu la experiențele signature","Beneficii VIP la evenimente pentru doi","Amintiri foto și video personalizate pentru cuplu","Solicitări către concierge","Oferte de călătorie exclusive pentru cupluri","Experiențe doar pe bază de invitație"]}');