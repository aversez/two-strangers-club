-- Launch configuration for the eight existing plans. Idempotent; unrelated limits are preserved.

-- 1. AI refreshes per member per rolling 24 hours, by tier, merged into the existing limits.
UPDATE public.membership_plans p
SET limits = coalesce(p.limits, '{}'::jsonb) || jsonb_build_object('ai.daily_recommendation_limit', q.ai_limit)
FROM (VALUES (0, 1), (1, 3), (2, 10), (3, 30)) AS q(tier_rank, ai_limit)
WHERE p.tier_rank = q.tier_rank
  AND p.slug IN ('essential', 'plus', 'premium', 'black', 'couple_essential', 'couple_plus', 'couple_premium', 'couple_black');

-- 2. Couple plans: monthly price per couple (80% of one individual price), active, same rights as the individual tier.
UPDATE public.membership_plans c
SET price_monthly_cents = v.price_cents,
    price_yearly_cents = 0,
    monthly_points = 0,
    is_active = true,
    entitlements = i.entitlements
FROM (VALUES ('couple_essential', 'essential', 0), ('couple_plus', 'plus', 1592), ('couple_premium', 'premium', 3992), ('couple_black', 'black', 7992)) AS v(couple_slug, individual_slug, price_cents)
JOIN public.membership_plans i ON i.slug = v.individual_slug
WHERE c.slug = v.couple_slug;

-- 3. Benefit texts: only what works today, in the three languages. Working rights are listed by the app from the entitlements.
UPDATE public.membership_plans p
SET benefits = b.benefits
FROM (VALUES
  ('essential', '{"en":["Member discovery","Connections, messages and community","Booking of published experiences","Voluntary check-in and nearby invitations"],"de":["Mitglieder entdecken","Verbindungen, Nachrichten und Community","Buchung veröffentlichter Erlebnisse","Freiwilliger Check-in und Einladungen in der Nähe"],"ro":["Descoperirea membrilor","Conexiuni, mesaje și comunitate","Rezervarea experiențelor publicate","Check-in voluntar și invitații în apropiere"]}'::jsonb),
  ('plus', '{"en":["Everything in Essential"],"de":["Alles aus Essential"],"ro":["Tot ce include Essential"]}'::jsonb),
  ('premium', '{"en":["Everything in Plus"],"de":["Alles aus Plus"],"ro":["Tot ce include Plus"]}'::jsonb),
  ('black', '{"en":["Everything in Premium"],"de":["Alles aus Premium"],"ro":["Tot ce include Premium"]}'::jsonb),
  ('couple_essential', '{"en":["One shared profile for both partners","Member discovery","Connections, messages and community","Booking of published experiences","Voluntary check-in and nearby invitations"],"de":["Ein gemeinsames Profil für beide Partner","Mitglieder entdecken","Verbindungen, Nachrichten und Community","Buchung veröffentlichter Erlebnisse","Freiwilliger Check-in und Einladungen in der Nähe"],"ro":["Un profil comun pentru ambii parteneri","Descoperirea membrilor","Conexiuni, mesaje și comunitate","Rezervarea experiențelor publicate","Check-in voluntar și invitații în apropiere"]}'::jsonb),
  ('couple_plus', '{"en":["Everything in Couple Essential","Applies to both linked partners"],"de":["Alles aus Couple Essential","Gilt für beide verknüpften Partner"],"ro":["Tot ce include Couple Essential","Se aplică ambilor parteneri legați"]}'::jsonb),
  ('couple_premium', '{"en":["Everything in Couple Plus","Applies to both linked partners"],"de":["Alles aus Couple Plus","Gilt für beide verknüpften Partner"],"ro":["Tot ce include Couple Plus","Se aplică ambilor parteneri legați"]}'::jsonb),
  ('couple_black', '{"en":["Everything in Couple Premium","Applies to both linked partners"],"de":["Alles aus Couple Premium","Gilt für beide verknüpften Partner"],"ro":["Tot ce include Couple Premium","Se aplică ambilor parteneri legați"]}'::jsonb)
) AS b(slug, benefits)
WHERE p.slug = b.slug;